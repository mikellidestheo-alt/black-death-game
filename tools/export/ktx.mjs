// Packs one picture as KTX2: node ktx.mjs in.png out.ktx2 colour|normal|data
import { encodeToKTX2 } from 'ktx2-encoder';
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [from, to, kind, normalSize = '2048'] = process.argv.slice(2);
const isNormal = kind === 'normal', isColour = kind === 'colour';
let png = readFileSync(from);
const most = kind === 'data' ? Math.min(1024, +normalSize) : isNormal ? +normalSize : 4096; // roughness and shade need less detail
if ((await sharp(png).metadata()).width > most) png = await sharp(png).resize(most).png().toBuffer();
const imageDecoder = async (buffer) => {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8Array(data) };
};
writeFileSync(to, await encodeToKTX2(new Uint8Array(png), {
  isUASTC: isNormal, isNormalMap: isNormal, isPerceptual: isColour, isSetKTX2SRGBTransferFunc: isColour,
  generateMipmap: true, needSupercompression: true, qualityLevel: 230, compressionLevel: 2,
  enableRDO: isNormal, rdoQualityLevel: 1.5, imageDecoder,
}));
