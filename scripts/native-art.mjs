// Run from the project root with npm run cap:art.
import sharp from "sharp";
import { mkdir, readdir, writeFile } from "node:fs/promises";

const res = "android/app/src/main/res";
const catalog = "ios/App/App/Assets.xcassets";
const background = "#FFFFFF";
const points = [];
for (let tooth = 0; tooth < 12; tooth++) {
  for (const [offset, radius] of [[-.29,81],[-.23,100],[.23,100],[.29,81]]) {
    const a = (tooth + offset) * Math.PI / 6;
    points.push((Math.cos(a)*radius).toFixed(3) + " " + (Math.sin(a)*radius).toFixed(3));
  }
}
const mark = '<path fill="#000000" fill-rule="evenodd" d="M' + points.join("L") +
  'Z M57 0a57 57 0 1 0 -114 0a57 57 0 1 0 114 0Z"/>';
function svg(w,h,diameter,bg=true) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  ${bg ? '<rect width="100%" height="100%" fill="'+background+'"/>' : ''}
  <g transform="translate(${w/2} ${h/2}) scale(${diameter/200})">${mark}</g></svg>`;
}
async function png(file,w,h,d,bg=true) {
  let img = sharp(Buffer.from(svg(w,h,d,bg)));
  if (bg) img = img.removeAlpha();
  await img.png().toFile(file);
}
await mkdir("resources", {recursive:true});
await writeFile("resources/gear.svg", svg(1024,1024,690));
await png("resources/play-icon.png",512,512,345);
await png(catalog+"/AppIcon.appiconset/AppIcon-512@2x.png",1024,1024,690);
for (const file of await readdir(catalog+"/Splash.imageset")) {
  if (file.endsWith(".png")) await png(catalog+"/Splash.imageset/"+file,2732,2732,420);
}
for (const dir of await readdir(res)) {
  if (!dir.startsWith("mipmap-") && !dir.startsWith("drawable")) continue;
  for (const file of await readdir(res+"/"+dir)) {
    if (!file.endsWith(".png")) continue;
    const path = res+"/"+dir+"/"+file;
    const {width:w,height:h} = await sharp(path).metadata();
    const fg = file.includes("foreground");
    const size = file === "splash.png" ? Math.min(w,h)*.32 : w*(fg ? .46 : .69);
    await png(path,w,h,size,!fg);
  }
}
