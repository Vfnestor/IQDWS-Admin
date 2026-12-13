const bridge = window.iqdwsAdmin;
const runtime = document.getElementById("runtime");
runtime.textContent = bridge
  ? `${bridge.application} | نسخه ${bridge.version} | ${bridge.platform}`
  : "پل امن دسکتاپ در دسترس نیست";
