const createGame = require("./game");
const scoring = require("./public/scoring");
const http = require("node:http"),
  fs = require("node:fs"),
  { randomUUID, randomInt } = require("node:crypto");
const server = http.createServer((req, res) => {
  let path = req.url.split("?")[0];
  if (path === "/") path = "/index.html";
  const type = {
    "/index.html": "text/html",
    "/app.js": "text/javascript",
    "/scoring.js": "text/javascript",
    "/wheel.js": "text/javascript",
    "/ui.js": "text/javascript",
    ...Object.fromEntries(
      ["tooth", "roll", "open", "close"].map((name) => [
        "/" + name + ".wav",
        "audio/wav",
      ]),
    ),
    "/style.css": "text/css",
  }[path];
  if (!type && !/^\/(latin|cyrillic)\.woff2$/.test(path))
    return res.writeHead(404).end();
  const file = type
    ? "public" + path
    : "node_modules/@fontsource-variable/manrope/files/manrope-" +
      path.slice(1, -6) +
      "-wght-normal.woff2";
  fs.readFile(file, (err, data) =>
    err
      ? res.writeHead(404).end()
      : res
          .writeHead(200, {
            "Content-Type": type ? type + "; charset=utf-8" : "font/woff2",
          })
          .end(data),
  );
});
const io = new (require("socket.io").Server)(server, {
  maxHttpBufferSize: 32000,
});
const connect = createGame(scoring, randomUUID, randomInt);
io.on("connection", (socket) => {
  const session = connect(
    socket.id,
    (event, data) => socket.emit(event, data),
    () => socket.disconnect(true),
    typeof socket.handshake.auth.ticket === "string" &&
      socket.handshake.auth.ticket.length === 36
      ? socket.handshake.auth.ticket
      : randomUUID(),
  );
  socket.on("action", session.action);
  socket.on("disconnect", session.leave);
});
server.listen(process.env.PORT || 3000, () =>
  console.log(server.address().port),
);
