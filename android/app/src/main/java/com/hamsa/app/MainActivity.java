package com.hamsa.app;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

public class MainActivity extends Activity {
    static final String HOST = "hamsa-web-production.up.railway.app";
    static final String HOME = "https://" + HOST + "/";
    static final int REQ_FILE = 71, REQ_CAP = 72, BAR = 0xFF12396B;

    WebView wv;
    FrameLayout root;
    ValueCallback<Uri[]> fileCb;
    Uri capUri;
    String pendingGoogle;
    int permSeq = 100;
    final Map<Integer, Runnable[]> perms = new HashMap<>();

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        root = new FrameLayout(this);
        root.setBackgroundColor(BAR);
        wv = new WebView(this);
        wv.setBackgroundColor(0xFFFFFFFF);
        root.addView(wv, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        root.setOnApplyWindowInsetsListener((v, i) -> {
            int l, t, r, bt;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets in = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                l = in.left; t = in.top; r = in.right; bt = in.bottom;
            } else {
                l = i.getSystemWindowInsetLeft(); t = i.getSystemWindowInsetTop(); r = i.getSystemWindowInsetRight(); bt = i.getSystemWindowInsetBottom();
            }
            v.setPadding(l, t, r, bt);
            return i;
        });
        root.requestApplyInsets();

        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel("msgs", "الرسائل والإشعارات", NotificationManager.IMPORTANCE_HIGH);
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 99);
        }

        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " HamsaApp/1");
        CookieManager.getInstance().setAcceptCookie(true);
        wv.addJavascriptInterface(new Bridge(), "HamsaNative");

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                String sc = u.getScheme() == null ? "" : u.getScheme();
                if (sc.equals("hamsa")) { handleDeepLink(u); return true; }
                if ((sc.equals("https") || sc.equals("http")) && HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                if (pendingGoogle != null) { String t = pendingGoogle; pendingGoogle = null; fireGoogle(t); }
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) {
                    String h = "<html dir='rtl'><body style='font-family:sans-serif;text-align:center;padding:60px 24px;color:#12396b'><h2>لا يوجد اتصال بالإنترنت</h2><p>تحقق من الشبكة ثم أعد المحاولة.</p><p><a href='" + HOME + "' style='display:inline-block;margin-top:14px;padding:12px 28px;background:#12396b;color:#fff;border-radius:24px;text-decoration:none'>إعادة المحاولة</a></p></body></html>";
                    v.loadDataWithBaseURL(HOME, h, "text/html", "utf-8", null);
                }
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                String[] acc = p.getAcceptTypes();
                StringBuilder sb = new StringBuilder();
                if (acc != null) for (String a : acc) sb.append(a).append(',');
                String a = sb.toString();
                if (p.isCaptureEnabled() && (a.contains("image") || a.contains("video"))) {
                    final boolean video = a.contains("video") && !a.contains("image");
                    ask(new String[]{Manifest.permission.CAMERA}, () -> startCapture(video), () -> endChooser(null));
                    return true;
                }
                try { startActivityForResult(p.createIntent(), REQ_FILE); }
                catch (Exception e) { fileCb = null; return false; }
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest r) {
                runOnUiThread(() -> {
                    java.util.ArrayList<String> need = new java.util.ArrayList<>();
                    for (String res : r.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) need.add(Manifest.permission.CAMERA);
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) need.add(Manifest.permission.RECORD_AUDIO);
                    }
                    if (need.isEmpty()) { r.deny(); return; }
                    ask(need.toArray(new String[0]), () -> r.grant(r.getResources()), r::deny);
                });
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(final String origin, final GeolocationPermissions.Callback cb) {
                ask(new String[]{Manifest.permission.ACCESS_FINE_LOCATION}, () -> cb.invoke(origin, true, false), () -> cb.invoke(origin, false, false));
            }
        });

        wv.setDownloadListener((url, ua, cd, mime, len) -> {
            if (url.startsWith("https://" + HOST + "/")) download(url, Uri.parse(url).getLastPathSegment());
        });

        if (!handleIntent(getIntent())) wv.loadUrl(HOME);
    }

    /* ---- مساعدات ---- */
    void js(final String code) { runOnUiThread(() -> { if (wv != null) wv.evaluateJavascript(code, null); }); }
    void toast(final String m) { runOnUiThread(() -> Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show()); }

    void ask(String[] ps, Runnable ok, Runnable no) {
        boolean all = true;
        for (String p : ps) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) all = false;
        if (all) { ok.run(); return; }
        int code = ++permSeq;
        perms.put(code, new Runnable[]{ok, no});
        requestPermissions(ps, code);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] ps, int[] res) {
        Runnable[] cb = perms.remove(code);
        if (cb == null) return;
        boolean all = res.length > 0;
        for (int r : res) if (r != PackageManager.PERMISSION_GRANTED) all = false;
        (all ? cb[0] : cb[1]).run();
    }

    void endChooser(Uri[] u) { if (fileCb != null) { fileCb.onReceiveValue(u); fileCb = null; } }

    void startCapture(boolean video) {
        try {
            File dir = new File(getCacheDir(), "cap"); dir.mkdirs();
            File f = new File(dir, System.currentTimeMillis() + (video ? ".mp4" : ".jpg"));
            capUri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent i = new Intent(video ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, capUri);
            i.setClipData(ClipData.newRawUri("", capUri));
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(i, REQ_CAP);
        } catch (Exception e) { toast("تعذّر فتح الكاميرا"); endChooser(null); }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE) endChooser(WebChromeClient.FileChooserParams.parseResult(res, data));
        else if (req == REQ_CAP) endChooser(res == RESULT_OK && capUri != null ? new Uri[]{capUri} : null);
    }

    boolean handleIntent(Intent i) {
        if (i == null || i.getData() == null) return false;
        Uri u = i.getData();
        if ("hamsa".equals(u.getScheme())) { handleDeepLink(u); return false; }
        if (("https".equals(u.getScheme())) && HOST.equals(u.getHost())) { wv.loadUrl(u.toString()); return true; }
        return false;
    }

    void handleDeepLink(Uri u) {
        String t = u.getQueryParameter("id_token");
        if (t == null) t = "";
        if (wv.getUrl() == null) pendingGoogle = t; else fireGoogle(t);
    }

    void fireGoogle(String token) { js("window.__hnGoogle&&window.__hnGoogle(" + JSONObject.quote(token) + ")"); }

    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); handleIntent(i); }

    @Override
    public void onBackPressed() { if (wv.canGoBack()) wv.goBack(); else super.onBackPressed(); }

    void download(String url, String name) {
        try {
            DownloadManager.Request q = new DownloadManager.Request(Uri.parse(url));
            q.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            q.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safe(name));
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(q);
            toast("جارٍ التنزيل…");
        } catch (Exception e) { toast("تعذّر التنزيل"); }
    }

    static String safe(String n) {
        String s = n == null ? "file" : n.replaceAll("[^\\p{L}\\p{N}._ -]", "_");
        return s.isEmpty() ? "file" : s;
    }

    /* ---- الجسر مع صفحة الويب ---- */
    class Bridge {
        @JavascriptInterface
        public int version() { return 1; }

        @JavascriptInterface
        public void contacts(final String cb) {
            runOnUiThread(() -> ask(new String[]{Manifest.permission.READ_CONTACTS},
                    () -> new Thread(() -> readContacts(cb)).start(),
                    () -> js("window.__hnResolve(" + JSONObject.quote(cb) + ",{error:'denied'})")));
        }

        @JavascriptInterface
        public boolean hasContacts() { return checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED; }

        @JavascriptInterface
        public void openFile(final String url, final String mime, final String name) {
            if (url == null || !url.startsWith("https://" + HOST + "/")) return;
            new Thread(() -> {
                try {
                    File dir = new File(getCacheDir(), "open"); dir.mkdirs();
                    File[] old = dir.listFiles();
                    if (old != null) for (File o : old) if (System.currentTimeMillis() - o.lastModified() > 3600e3) o.delete();
                    File f = new File(dir, safe(name));
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(15000); c.setReadTimeout(60000);
                    try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(f)) {
                        byte[] buf = new byte[16384]; int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    }
                    final Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                    final Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(uri, (mime == null || mime.isEmpty()) ? "*/*" : mime);
                    i.setClipData(ClipData.newRawUri("", uri));
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    runOnUiThread(() -> {
                        try { startActivity(i); }
                        catch (ActivityNotFoundException e) { toast("لا يوجد تطبيق على الهاتف لفتح هذا النوع من الملفات"); }
                    });
                } catch (Exception e) { toast("تعذّر فتح الملف"); }
            }).start();
        }

        @JavascriptInterface
        public void saveFile(final String url, final String name) {
            if (url == null || !url.startsWith("https://" + HOST + "/")) return;
            runOnUiThread(() -> download(url, name));
        }

        @JavascriptInterface
        public void notify(final String title, final String body, final String tag) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(MainActivity.this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    PendingIntent pi = PendingIntent.getActivity(MainActivity.this, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                    Notification.Builder nb = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(MainActivity.this, "msgs") : new Notification.Builder(MainActivity.this);
                    nb.setSmallIcon(getApplicationInfo().icon).setContentTitle(title).setContentText(body).setContentIntent(pi).setAutoCancel(true);
                    ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(tag == null ? "n" : tag, 1, nb.build());
                } catch (Exception e) { }
            });
        }

        @JavascriptInterface
        public void googleSignIn(final String clientId, final String nonce) {
            Uri u = Uri.parse("https://accounts.google.com/o/oauth2/v2/auth").buildUpon()
                    .appendQueryParameter("client_id", clientId)
                    .appendQueryParameter("redirect_uri", HOME + "oauth-cb")
                    .appendQueryParameter("response_type", "id_token")
                    .appendQueryParameter("scope", "openid email profile")
                    .appendQueryParameter("nonce", nonce)
                    .appendQueryParameter("prompt", "select_account")
                    .build();
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                catch (Exception e) { toast("تعذّر فتح تسجيل الدخول عبر Google"); }
            });
        }
    }

    void readContacts(String cb) {
        try {
            LinkedHashMap<Long, JSONObject> map = new LinkedHashMap<>();
            String[] proj = {ContactsContract.CommonDataKinds.Phone.CONTACT_ID, ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER};
            try (Cursor c = getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, proj, null, null, null)) {
                if (c != null) while (c.moveToNext()) {
                    long id = c.getLong(0);
                    String num = c.getString(2);
                    if (num == null || num.isEmpty()) continue;
                    JSONObject o = map.get(id);
                    if (o == null) { o = new JSONObject(); o.put("n", c.getString(1) == null ? "" : c.getString(1)); o.put("t", new JSONArray()); map.put(id, o); }
                    o.getJSONArray("t").put(num);
                }
            }
            JSONArray arr = new JSONArray();
            for (JSONObject o : map.values()) arr.put(o);
            JSONObject res = new JSONObject(); res.put("list", arr);
            js("window.__hnResolve(" + JSONObject.quote(cb) + "," + res.toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")");
        } catch (Exception e) {
            js("window.__hnResolve(" + JSONObject.quote(cb) + ",{error:'fail'})");
        }
    }
}
