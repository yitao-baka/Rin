import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Keep the preset's generated entry point intact and put the compatibility layer around it.
const dir = '.rin/dist/web';
const configFile = `${dir}/server/wrangler.json`;
const config = JSON.parse(await readFile(configFile, 'utf8'));
const script = await readFile('downloads.js');
const name = `downloads-${createHash('sha256').update(script).digest('hex').slice(0,12)}.js`;
await writeFile(`${dir}/client/${name}`, script);
await copyFile('routes.js', `${dir}/server/routes.js`);
const worker = await readFile('worker.js', 'utf8');
await writeFile(`${dir}/server/blog.js`, worker.replace('__DOWNLOAD_SCRIPT__', name));
config.main = './blog.js';
await writeFile(configFile, JSON.stringify(config, null, 2));
