// EmerD boot helper (G-15, 2026-12-18): moved out of index.html so the
// Content-Security-Policy can forbid inline scripts. Shows the retry
// button if the app bundle fails to boot, and hides the splash.
(function(){var b=document.getElementById("bootRetry");if(!b)return;b.onclick=function(){location.reload();};setTimeout(function(){if(document.getElementById("bootRetry"))b.style.display="inline-block";},8000);})();
function hideSplash(){var s=document.getElementById("splash");if(!s)return;s.style.opacity="0";setTimeout(function(){if(s.parentNode)s.parentNode.removeChild(s);},500);}
setTimeout(hideSplash,3000); // safety cap: never cover the app longer than 3s
