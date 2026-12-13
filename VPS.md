# VPS setup

What the server needs before the comments change deploys. Until now nginx served the build's
static files. With comments, the site is a Node server (adapter-node) that renders posts on each
request and talks to Isso, which stores the comments. Do this for prod (jmuzina.io) and dev
(dev.jmuzina.io); each gets its own system user, Node service, Isso instance and database.

```text
browser ──https──▶ nginx ──▶ Node site (127.0.0.1:3001, prod / 3002, dev)
                               └──▶ Isso (127.0.0.1:8081 / 8082) ──▶ SQLite, SMTP
your device ──WireGuard──▶ nginx sets X-Site-Owner: 1 ──▶ same Node site, you're the owner
```

Nothing but nginx listens on a public address. Isso is never reachable from the internet, so
comment data, author hashes and moderation links only pass through the site or the tunnel.

## Node

Install Node 26 system-wide (the version in `package.json` `devEngines`), for example from
NodeSource's apt repository. CI builds a self-contained `build/`: every dependency is a dev
dependency and gets bundled, so the server needs no `node_modules` and no package manager.

## The site service

For each deploy user (the `VPS_USER` secret of the GitHub environment):

1. Let its user services run without a login session: `loginctl enable-linger <user>`.
2. As that user, create `~/.config/jmuzina-site.env`, mode `600`:

   ```sh
   HOST=127.0.0.1
   PORT=3001                      # 3002 for dev
   # nginx sets X-Real-IP to the visitor's address and overwrites any value the visitor sent
   ADDRESS_HEADER=x-real-ip
   ISSO_URL=http://127.0.0.1:8081 # 8082 for dev
   ISSO_HASH_SALT=<the salt from this environment's isso.cfg [hash]>
   OWNER_EMAIL=<the address your comments are posted with>
   ```

   `OWNER_EMAIL` never reaches a browser. Only requests through the tunnel post with it, and the
   public form drops it if a visitor types it, so it doesn't need to be secret. Leave it unset
   and no one can post as the author.

3. Create `~/.config/systemd/user/site.service`:

   ```ini
   [Unit]
   Description=jmuzina.io site

   [Service]
   EnvironmentFile=%h/.config/jmuzina-site.env
   WorkingDirectory=%h/app
   ExecStart=/usr/bin/node %h/app/index.js
   Restart=on-failure

   [Install]
   WantedBy=default.target
   ```

4. `systemctl --user daemon-reload && systemctl --user enable site`. It starts after the first
   deploy fills `~/app`.

The deploy job (`.github/workflows/ci.yml`) copies the build into `~/app` with rsync and runs
`systemctl --user restart site` over SSH. Check that the deploy key in `authorized_keys` isn't
limited to rsync (a `command="rrsync ..."` option), or the restart fails. A restart drops
requests for about a second, and nginx answers 502 meanwhile.

The old deploy synced into the home directory itself. Once the new service runs, delete the
old static files there; leave `.config`, `.ssh` and `app`.

## Isso

Install Isso 0.14 into a virtualenv as root, for example `/opt/isso`, and run one instance per
environment under its own system user (`isso-prod`, `isso-dev`) with a database in
`/var/lib/isso-prod/comments.db`. The settings that matter, in `/etc/isso/prod.cfg`:

```ini
[general]
dbpath = /var/lib/isso-prod/comments.db
host = https://jmuzina.io/
notify = smtp
# The edit window, and how long the commenter's cookie lasts. The privacy page says 15 minutes.
max-age = 15m

[admin]
enabled = true
password = <long random password>

[moderation]
enabled = true
approve-if-email-previously-approved = false
# Isso purges at startup and then every purge-after, so an unapproved comment lives at most
# twice this. The privacy page says 60 days.
purge-after = 30d

[server]
listen = http://127.0.0.1:8081
# Where moderation links in emails point. Only the tunnel reaches /isso/ (see nginx).
public-endpoint = https://jmuzina.io/isso
trusted-proxies = 127.0.0.1

[guard]
enabled = true
# An edit posts a new comment, so it counts too
ratelimit = 3
require-author = false
require-email = false

[markup]
renderer = mistune

[hash]
# Random and private. The site needs the same value as ISSO_HASH_SALT to mark your comments.
salt = <random string>
algorithm = pbkdf2

[smtp]
host = <your provider's SMTP submission host>
port = 587
security = starttls
username = <SMTP user>
password = <SMTP app password>
to = <where moderation emails go>
from = jmuzina.io comments <address your provider lets you send from>
timeout = 10
```

Set `from` yourself: Isso's default sender name is a German joke. Run it with a system unit such
as `ExecStart=/opt/isso/bin/isso -c /etc/isso/prod.cfg run` and `User=isso-prod`.

### Moderation

Each new comment, and each edit, which arrives as a new comment, emails you its text, name,
email and anonymized IP, with Activate and Delete links. The links open
`https://jmuzina.io/isso/...`, which only answers through the tunnel, so turn WireGuard on to
moderate. Isso's admin page is at `/isso/admin`, behind the same gate.

An edit deletes the old comment, so the old email's links stop working and you can't approve
text you haven't seen. One gap remains: SQLite reuses the highest ID after it's deleted, so a link
in an old email can act on a newer comment with that ID. Rejecting comments with the Delete
link, rather than letting them expire, keeps the window short.

To remove a deleted comment's leftover data on request, as the privacy page promises:

```sh
sqlite3 /var/lib/isso-prod/comments.db \
  "UPDATE comments SET email = NULL, remote_addr = '0.0.0.0' WHERE id = <id> AND mode = 4;"
```

### Backups

Back up each database daily with SQLite's online backup, which is safe while Isso runs, and copy
the result off the server:

```sh
sqlite3 /var/lib/isso-prod/comments.db ".backup '/var/backups/isso/prod-$(date +%F).db'"
find /var/backups/isso -name '*.db' -mtime +30 -delete
```

A systemd timer or cron job works. Keep the backups as private as the database: they hold
commenters' emails.

## nginx

Replace each site's static `root` with a proxy to its Node service. The `geo` block marks
requests from your WireGuard subnet as yours (see [WireGuard](#wireguard) for how they get
there):

```nginx
# Your WireGuard subnets. Requests from these addresses are the site owner's: they can post as
# the author, reach Isso, and use any owner-only feature added later.
geo $site_owner {
    default "";
    10.0.0.0/24 1;
    # fd42::/64 1;   if the tunnel has IPv6 (see WireGuard)
}

server {
    server_name jmuzina.io;
    # existing listen and TLS lines

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        # Replaces whatever the visitor sent. An empty value sends no header at all.
        proxy_set_header X-Site-Owner $site_owner;
    }

    location /isso/ {
        if ($site_owner = "") {
            return 404;
        }
        proxy_pass http://127.0.0.1:8081/;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

The site streams a post: the article goes out at once and the comments follow when Isso answers.
It sends `X-Accel-Buffering: no` so nginx passes the article on without waiting.

Use the same `geo` block and headers in dev.jmuzina.io's server block, with its own ports. A
later owner-only feature reads `locals.owner` in the site and, if it needs its own nginx
location, gates it on `$site_owner` like `/isso/`. If you ever put a cache in front of the site,
it must skip owner requests, or it could serve an owner's page to visitors.

## WireGuard

You're the site owner when your request reaches nginx through the tunnel, so it comes from your
WireGuard address. To get there without any DNS or hostname changes, your devices route the
server's own public addresses through the tunnel: jmuzina.io resolves as usual, but the request
travels encrypted through WireGuard and arrives from, say, `10.0.0.2`. Only a device holding one
of your WireGuard keys can do that.

### On the server

- **WireGuard config: no change.** Each `[Peer]` already lists that device's tunnel address, and a
  packet from it to the server's public address is for the server itself, so it needs no
  forwarding or NAT.
- **Firewall:** allow HTTPS in on the WireGuard interface. If only Matomo's port is open on `wg0`
  now, add 443 (and 80, if nginx redirects HTTP), for example
  `ufw allow in on wg0 to any port 443 proto tcp`.
- **nginx:** the `geo` block above, with your real tunnel subnets. `listen` lines bound to the
  public address need no change: packets through the tunnel are still addressed to it.

### On each device you use as the owner

First see which addresses the site has: `dig +short A jmuzina.io` and
`dig +short AAAA jmuzina.io`.

- **Android (the WireGuard app):** edit the tunnel, and in the peer's **Allowed IPs** add the
  server's IPv4 address as `/32`, and its IPv6 address as `/128` if it has one. Leave the endpoint
  as it is. The app keeps its own encrypted connection out of the tunnel, so the server's address
  in Allowed IPs doesn't loop. A full tunnel (`0.0.0.0/0, ::/0`) already covers it.
- **Linux with `wg-quick`:** a split tunnel with the server's address in `AllowedIPs` loops, because
  the encrypted packets to the endpoint would be routed into the tunnel too. `wg-quick` only avoids
  that for a full tunnel, so use a full tunnel, or a second full-tunnel profile, when you want to
  act as the owner.
- **macOS, Windows, iOS:** not checked. Add the same Allowed IPs, then check that the post's form
  says "Posting as Julie Mužina".

**IPv6:** if the site has an IPv6 address, the tunnel has to carry IPv6, or the browser can reach
the site over IPv6 outside the tunnel and you're a visitor. If your tunnel is IPv4 only, give it
IPv6 addresses from a private range: `Address = fd42::1/64` on the server, `Address = fd42::2/128`
on the device, add `fd42::2/128` to that device's `[Peer]` `AllowedIPs` on the server, and add
`fd42::/64` to the `geo` block. Devices you don't change keep working as now: they just aren't
the owner on jmuzina.io.

### Living with it

- While connected, you're the owner on jmuzina.io and dev.jmuzina.io. To see the site as a
  visitor, disconnect or use another device.
- If the tunnel drops, you're a visitor: a reply waits for moderation and carries no Author label.
  The "Posting as" line on the form says which you are. Android's Always-on VPN setting keeps the
  tunnel up.
- A lost device: remove its `[Peer]` from the server (`wg set wg0 peer <public key> remove`, and
  from the config file).
- If the server's public address changes, update the devices' Allowed IPs.

## Check it

After the first deploy:

- `curl -sI https://jmuzina.io/blog/<post>` shows `x-accel-buffering: no`, and a post loads with
  its comments.
- From outside the tunnel, `curl -s -H 'X-Site-Owner: 1' https://jmuzina.io/blog/<post>`
  shows the public form, with name and email fields, and `https://jmuzina.io/isso/admin` answers 404.
- On your phone with WireGuard on, a post's form says "Posting as Julie Mužina"; with it off, the
  form asks for a name and email. Post a reply, approve it from
  the email, and check that it shows the Author label to a browser off the tunnel.
- Stop Isso: posts still load, and say the comments couldn't be loaded.
