const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("iqdwsAdmin",Object.freeze({
  application:"IQDWS Admin",version:"0.1.0",platform:process.platform
}));
