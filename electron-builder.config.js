/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: "local.voxledger.app",
  productName: "VoxLedger",
  directories: {
    output: "release"
  },
  files: [
    "dist/**/*",
    "package.json"
  ],
  win: {
    target: "nsis",
    signAndEditExecutable: false
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true
  }
};
