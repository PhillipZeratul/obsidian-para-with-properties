// copy-plugin.js
const fs = require('fs-extra');
const path = require('path');

// --- CONFIGURATION ---
// IMPORTANT: Change this to the absolute path of your test vault's plugins folder.
// Use forward slashes, even on Windows.
const destination = 'E:/DOCUMENTS/Nutstore/DevVault/.obsidian/plugins/obsidian-para-with-properties';
// --------------------

const filesToCopy = [
  'main.js',
  'manifest.json',
  'styles.css',
];

// Ensure the destination directory exists
fs.ensureDirSync(destination);

for (const file of filesToCopy) {
  const sourcePath = path.join(__dirname, file);
  const destPath = path.join(destination, file);
  
  if (fs.existsSync(sourcePath)) {
    fs.copySync(sourcePath, destPath);
    console.log(`Copied ${file} to ${destination}`);
  }
}

console.log('Plugin files copied successfully!');