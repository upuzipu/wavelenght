const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const output = "dist";
fs.mkdirSync(output, { recursive: true });
const copy = (file, name = path.basename(file)) =>
  fs.copyFileSync(file, path.join(output, name));
for (const file of ["app.js", "ui.js", "wheel.js", "scoring.js", "style.css"])
  copy("public/" + file);
for (const file of [
  "game.js",
  "pages.js",
  "BENCHO-LICENSE.txt",
  "LICENSE",
  "node_modules/peerjs/dist/peerjs.min.js",
])
  copy(file);
copy("node_modules/peerjs/LICENSE", "peerjs-LICENSE.txt");
const fonts = "node_modules/@fontsource-variable/manrope";
copy(fonts + "/LICENSE", "manrope-LICENSE.txt");
for (const lang of ["latin", "cyrillic"])
  copy(
    fonts + "/files/manrope-" + lang + "-wght-normal.woff2",
    lang + ".woff2",
  );
const html = fs
  .readFileSync("public/index.html", "utf8")
  .replace(
    '<script src="./socket.io/socket.io.js"></script>',
    '<script src="./peerjs.min.js"></script>\n<script src="./game.js"></script>\n<script src="./pages.js"></script>',
  );
if (html.includes("socket.io") || !html.includes("./pages.js"))
  throw new Error("Missing Pages transport");
// Pages caches files independently. Give changed scripts and styles new URLs
// while keeping the original paths available to already cached HTML.
const versioned = html.replace(
  /(src|href)="\.\/([\w.-]+\.(?:js|css))"/g,
  (_, attr, name) => {
    const content = fs.readFileSync(path.join(output, name));
    const version = createHash("sha256")
      .update(content)
      .digest("hex")
      .slice(0, 12);
    return `${attr}="./${name}?v=${version}"`;
  },
);
fs.writeFileSync(output + "/index.html", versioned);
