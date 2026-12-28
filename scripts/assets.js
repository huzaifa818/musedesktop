const fs = require("node:fs");
const { Resvg } = require("@resvg/resvg-js");

const source = fs.readFileSync("assets/icon.svg");
const render = (width) =>
  new Resvg(source, {
    fitTo: { mode: "width", value: width },
    font: { defaultFontFamily: "Arial" },
  })
    .render()
    .asPng();

fs.writeFileSync("assets/icon.png", render(1024));
fs.writeFileSync("assets/tray.png", render(36));

const sizes = [256, 128, 64, 48, 32, 24, 16];
const images = sizes.map((size) => render(size));
const directorySize = 6 + sizes.length * 16;
let offset = directorySize;
const directory = Buffer.alloc(directorySize);
directory.writeUInt16LE(0, 0);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);

for (let index = 0; index < sizes.length; index++) {
  const size = sizes[index];
  const image = images[index];
  const entry = 6 + index * 16;
  directory[entry] = size === 256 ? 0 : size;
  directory[entry + 1] = size === 256 ? 0 : size;
  directory[entry + 2] = 0;
  directory[entry + 3] = 0;
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(image.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += image.length;
}

fs.writeFileSync("assets/icon.ico", Buffer.concat([directory, ...images]));
