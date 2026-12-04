/**
 * PM2 config for flipbaz.com on 13.140.168.178 (next to sellpify.com and the rankkw sites).
 *
 * Its own app name and port (127.0.0.1, PORT in .env.local, picked by setup.sh), so it never touches the other sites on the server. The public reaches
 * it through nginx (scripts/server/setup.sh), which also passes the WebSocket upgrades on /socket.io/ (live chat).
 *
 *   pm2 logs flipbaz            # live logs
 *
 * Deploys: bash scripts/deploy.sh
 */
const fs = require("fs");
const path = require("path");

// The port is chosen once by scripts/server/setup.sh (the first free one from 4820) and kept in .env.local as PORT.
function portFromEnvFile() {
  try {
    const line = fs.readFileSync(path.join(__dirname, ".env.local"), "utf8").match(/^PORT=["']?(\d+)/m);
    return line ? Number(line[1]) : 0;
  } catch {
    return 0;
  }
}
const PORT = Number(process.env.PORT) || portFromEnvFile() || 4820;

module.exports = {
  apps: [
    {
      name: "flipbaz",
      // Custom server: Next.js + Socket.IO on one port (`npm start` = node server.js --production).
      script: "server.js",
      args: "--production",
      // server.js reads its security settings from the environment before Next.js loads .env.local, so Node loads
      // the file itself (as `npm start` does). One process: the IP blocklist and rate limits are kept in memory.
      node_args: `--env-file=.env.local --max-old-space-size=${Number(process.env.NODE_HEAP_MB) || 1536}`,
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      max_memory_restart: process.env.PM2_MAX_MEMORY || "2G",
      exp_backoff_restart_delay: 200,
      kill_timeout: 8000,
      merge_logs: true,
      time: true,
      env: {
        NODE_ENV: "production",
        PORT: String(PORT),
        HOST: "127.0.0.1",
      },
    },
  ],
};
