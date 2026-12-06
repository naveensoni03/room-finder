const http = require("node:http");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const originalEnhanceMiddleware = config.server?.enhanceMiddleware;

// Keep local phone traffic on the Expo port. Windows can allow Node/Expo while
// blocking a separate inbound connection to the Python development server.
config.server = {
  ...config.server,
  enhanceMiddleware(middleware, server) {
    const nextMiddleware = originalEnhanceMiddleware
      ? originalEnhanceMiddleware(middleware, server)
      : middleware;

    return (req, res, next) => {
      if (!/^\/(api|media)(\/|\?|$)/.test(req.url || "")) {
        return nextMiddleware(req, res, next);
      }

      const upstream = http.request(
        {
          hostname: "127.0.0.1",
          port: 8000,
          path: req.url,
          method: req.method,
          headers: { ...req.headers, host: "localhost:8000" },
        },
        (response) => {
          res.writeHead(response.statusCode || 502, response.headers);
          response.pipe(res);
        },
      );

      upstream.on("error", () => {
        if (!res.headersSent) {
          res.writeHead(502, { "Content-Type": "application/json" });
        }
        res.end(
          JSON.stringify({
            error:
              "Local RoomFinder API is unavailable. Start the Django server on port 8000.",
          }),
        );
      });
      req.pipe(upstream);
    };
  },
};

module.exports = config;
