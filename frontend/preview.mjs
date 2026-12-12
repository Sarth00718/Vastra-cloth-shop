// Offline lookbook build. Run after npm run build.
import fs from "node:fs";
import { build } from "esbuild";
const data = (p, type) =>
  "data:" + type + ";base64," + fs.readFileSync(p).toString("base64");
const photos = {};
for (const id of [
  83, 63, 44, 3, 9, 11, 22, 27, 45, 94, 80, 20, 47, 61, 14, 6, 35, 41, 18, 26, 65,
  74, 16, 86, 49, 101, 38, 66,
]) {
  photos[id] = data("public/looks/" + id + ".webp", "image/webp");
}
const bundle = await build({
  entryPoints: ["src/main.jsx"],
  write: false,
  format: "iife",
  bundle: true,
  minify: true,
  jsx: "automatic",
  define: { "import.meta.env": "{}", "process.env.NODE_ENV": '"production"' },
  loader: {
    ".css": "empty",
    ".png": "dataurl",
    ".jpg": "dataurl",
    ".webp": "dataurl",
  },
  plugins: [
    {
      name: "preview",
      setup(b) {
        b.onLoad({ filter: /main\.jsx$/ }, (args) => ({
          contents: fs
            .readFileSync(args.path, "utf8")
            .replaceAll("BrowserRouter", "HashRouter"),
          loader: "jsx",
        }));
        b.onLoad({ filter: /boutique\/catalog\.js$/ }, (args) => ({
          contents: fs
            .readFileSync(args.path, "utf8")
            .replace(
              /export const photo =[^]*?export const money/,
              "export const photo = id=>window.looks[id];export const small = src=>src;export const money",
            ),
        }));
      },
    },
  ],
});
const css = fs
  .readdirSync("dist/assets")
  .filter((f) => f.endsWith(".css"))
  .map((f) => fs.readFileSync("dist/assets/" + f, "utf8"))
  .join("\n")
  .replaceAll("/vastra-bloom.svg", data("public/vastra-bloom.svg", "image/svg+xml"))
  .replace(/\/assets\/[\w.-]+\.woff2/g, (path) =>
    data("dist" + path, "font/woff2"),
  );
fs.writeFileSync(
  "../../Vastra-Preview.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vastra · Lookbook</title><style>' +
    css +
    '</style><body><div id="root"></div><script>window.looks=' +
    JSON.stringify(photos) +
    ";" +
    bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") +
    "</script></body></html>",
);
