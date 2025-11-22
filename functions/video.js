export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // --- CONFIGURATION ---
  const PARAM_KEY = "download"; 
  const DOWNLOAD_FLAG = "dl"; 
  const ADMIN_PASSWORD = env.ADMIN_PASSWORD || "Soekyawwin@93";
  
  // Replace this with your R2 Public Domain (No trailing slash)
  const DEFAULT_R2_DOMAIN = "https://pub-xxx.r2.dev"; 

  let targetUrl = url.searchParams.get(PARAM_KEY);
  const shouldDownload = url.searchParams.get(DOWNLOAD_FLAG) === "true"; 
  
  if (targetUrl) {
    // Smart URL Handling: If just filename, append to default domain
    if (!targetUrl.startsWith("http")) {
        if (!targetUrl.startsWith("/")) targetUrl = "/" + targetUrl;
        targetUrl = DEFAULT_R2_DOMAIN + targetUrl;
    }

    const newHeaders = new Headers(request.headers);
    
    // Android User-Agent for APK compatibility
    newHeaders.set("User-Agent", "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36");
    
    // CRITICAL: Disable Gzip compression so APK players can read the raw stream
    newHeaders.delete("Accept-Encoding"); 

    if (request.headers.has("Range")) {
      newHeaders.set("Range", request.headers.get("Range"));
    }

    try {
      const response = await fetch(targetUrl, {
        method: request.method,
        headers: newHeaders,
        redirect: "follow"
      });

      // Pass through all original headers from R2 (Content-Type, Length, etc.)
      const responseHeaders = new Headers(response.headers);
      
      // Essential headers for streaming
      responseHeaders.set("Access-Control-Allow-Origin", "*");
      responseHeaders.set("Accept-Ranges", "bytes");
      
      responseHeaders.delete("Content-Disposition");
      if (shouldDownload) {
          const filename = targetUrl.substring(targetUrl.lastIndexOf('/') + 1);
          responseHeaders.set("Content-Disposition", `attachment; filename="${filename}"`);
      } else {
          responseHeaders.set("Content-Disposition", "inline");
      }

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
      });

    } catch (err) {
      return new Response("Proxy Error", { status: 500 });
    }
  }

  // Authentication Check
  const authHeader = request.headers.get("Authorization");
  if (!authHeader || authHeader.split(" ")[1] !== btoa("admin:" + ADMIN_PASSWORD)) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Admin Access"' }
    });
  }

  // Generator UI
  const html = `<!DOCTYPE html>
  <html><head><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Proxy Generator</title>
  <style>body{padding:20px;font-family:sans-serif;background:#f4f4f9}input{width:100%;padding:12px;margin:10px 0;border:1px solid #ccc;border-radius:4px;box-sizing:border-box}button{padding:12px;width:100%;background:#007bff;color:white;border:none;border-radius:4px;cursor:pointer;font-weight:bold}.copy-btn{background:#28a745;margin-top:5px}.dl-btn{background:#dc3545}</style>
  </head><body>
  <h3>Link Generator</h3>
  <label>File Name or Full URL</label>
  <input type="text" id="r2" placeholder="movie.mp4">
  <button onclick="gen()">Generate Links</button>
  
  <div style="margin-top:20px;border-top:1px solid #ccc;padding-top:15px">
    <label>Stream Link</label>
    <input type="text" id="stream" readonly onclick="this.select()">
    <button class="copy-btn" onclick="copy('stream')">Copy Stream Link</button>
    
    <br><br>
    <label>Download Link</label>
    <input type="text" id="dl" readonly onclick="this.select()">
    <button class="copy-btn dl-btn" onclick="copy('dl')">Copy Download Link</button>
  </div>

  <script>
    const proxyPath = window.location.pathname; 
    const param = "${PARAM_KEY}";
    const dlFlag = "${DOWNLOAD_FLAG}";

    function gen() {
      const val = document.getElementById('r2').value.trim();
      if(!val) return;
      const origin = window.location.origin;
      
      const sLink = origin + proxyPath + "?" + param + "=" + encodeURIComponent(val);
      const dLink = sLink + "&" + dlFlag + "=true";
      
      document.getElementById('stream').value = sLink;
      document.getElementById('dl').value = dLink;
    }
    
    function copy(id) {
      const el = document.getElementById(id);
      if(!el.value) return;
      el.select();
      el.setSelectionRange(0, 99999);
      navigator.clipboard.writeText(el.value).then(()=>alert("Copied!"));
    }
  </script></body></html>`;

  return new Response(html, { headers: { "content-type": "text/html" } });
}
