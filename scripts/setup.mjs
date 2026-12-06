import { copyFile } from 'node:fs/promises';
import { constants } from 'node:fs';

for (const [directory, filename] of [['api', '.env'], ['web', '.env.local']]) {
  const base = new URL(`../apps/${directory}/`, import.meta.url);
  const destination = `apps/${directory}/${filename}`;
  try {
    await copyFile(new URL('.env.example', base), new URL(filename, base), constants.COPYFILE_EXCL);
    console.log(`Created ${destination}`);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log(`Found ${destination}; kept existing values`);
  }
}
