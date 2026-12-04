package com.bookly.mobile

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLDecoder
import java.util.ArrayDeque
import java.util.UUID
import java.util.concurrent.Executors

class BooklyAndroidBridge(private val activity: MainActivity) {
  @JavascriptInterface
  fun pickFiles(requestId: String) {
    activity.openDocumentPicker(requestId)
  }

  @JavascriptInterface
  fun pickFolder(requestId: String) {
    activity.openFolderPicker(requestId)
  }

  @JavascriptInterface
  fun downloadUrl(requestId: String, rawUrl: String) {
    activity.downloadBookFromUrl(requestId, rawUrl)
  }
}

class MainActivity : TauriActivity() {
  private var appWebView: WebView? = null
  private val ioExecutor = Executors.newSingleThreadExecutor()

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.argb(0x14, 0x00, 0x00, 0x00))
    )
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.addJavascriptInterface(BooklyAndroidBridge(this), "__BOOKLY_ANDROID__")
  }

  override fun onDestroy() {
    appWebView = null
    ioExecutor.shutdownNow()
    super.onDestroy()
  }

  private fun emitPickerResult(
    requestId: String,
    cancelled: Boolean,
    paths: List<String>,
    batchDirPath: String?,
    error: String? = null
  ) {
    val payload = JSONObject().apply {
      put("requestId", requestId)
      put("cancelled", cancelled)
      put("paths", JSONArray(paths))
      if (batchDirPath != null) {
        put("batchDir", batchDirPath)
      }
      if (error != null) {
        put("error", error)
      }
    }

    runOnUiThread {
      val quoted = JSONObject.quote(payload.toString())
      appWebView?.evaluateJavascript(
        "window.__booklyOnAndroidPickerResult && window.__booklyOnAndroidPickerResult($quoted);",
        null
      )
    }
  }

  private fun stageDocumentUri(
    uri: Uri,
    displayNameHint: String?,
    mimeHint: String?,
    batchDir: File,
    index: Int
  ): String? {
    var rawName = displayNameHint
    if (rawName.isNullOrBlank()) {
      try {
        contentResolver.query(
          uri,
          arrayOf(OpenableColumns.DISPLAY_NAME),
          null,
          null,
          null
        )?.use { cursor ->
          if (cursor.moveToFirst()) {
            val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (nameIdx >= 0 && !cursor.isNull(nameIdx)) {
              rawName = cursor.getString(nameIdx)
            }
          }
        }
      } catch (_: Exception) {
        // Fallback to URI segment below
      }
    }

    val fallbackSegment = uri.lastPathSegment
      ?.substringAfterLast('/')
      ?.substringAfterLast(':')
      ?: "book"
    val chosenName = if (rawName.isNullOrBlank()) fallbackSegment else rawName!!
    val safeBase = chosenName
      .replace(Regex("[\\\\/:*?\"<>|\\u0000]"), "_")
      .trim()
      .ifEmpty { "book" }

    val lower = safeBase.lowercase()
    val resolvedMime = mimeHint ?: try {
      contentResolver.getType(uri)
    } catch (_: Exception) {
      null
    }

    val finalName = when {
      lower.endsWith(".pdf") || lower.endsWith(".epub") -> safeBase
      resolvedMime?.contains("pdf", ignoreCase = true) == true -> "$safeBase.pdf"
      resolvedMime?.contains("epub", ignoreCase = true) == true -> "$safeBase.epub"
      else -> safeBase
    }

    val slotDir = File(batchDir, index.toString()).apply { mkdirs() }
    val targetFile = File(slotDir, finalName)

    contentResolver.openInputStream(uri)?.use { input ->
      FileOutputStream(targetFile).use { output ->
        input.copyTo(output, 64 * 1024)
      }
    } ?: return null

    if (targetFile.length() <= 0L) {
      targetFile.delete()
      return null
    }

    return targetFile.absolutePath
  }

  fun openDocumentPicker(requestId: String) {
    runOnUiThread {
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "*/*"
        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        putExtra(
          Intent.EXTRA_MIME_TYPES,
          arrayOf("application/pdf", "application/epub+zip", "application/octet-stream")
        )
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }

      try {
        launchActivityForResult(intent) { result ->
          val data = result?.data
          if (result?.resultCode != Activity.RESULT_OK || data == null) {
            emitPickerResult(requestId, cancelled = true, paths = emptyList(), batchDirPath = null)
            return@launchActivityForResult
          }

          val uris = mutableListOf<Uri>()
          val clip = data.clipData
          if (clip != null) {
            for (i in 0 until clip.itemCount) {
              clip.getItemAt(i)?.uri?.let { uris.add(it) }
            }
          } else {
            data.data?.let { uris.add(it) }
          }

          if (uris.isEmpty()) {
            emitPickerResult(requestId, cancelled = true, paths = emptyList(), batchDirPath = null)
            return@launchActivityForResult
          }

          ioExecutor.execute {
            val batchDir = File(cacheDir, "bookly_import_${UUID.randomUUID()}").apply { mkdirs() }
            try {
              val staged = mutableListOf<String>()
              uris.forEachIndexed { idx, uri ->
                try {
                  stageDocumentUri(uri, null, null, batchDir, idx)?.let { staged.add(it) }
                } catch (_: Exception) {
                  // Skip unreadable URI
                }
              }
              if (staged.isEmpty()) {
                batchDir.deleteRecursively()
                emitPickerResult(requestId, cancelled = false, paths = emptyList(), batchDirPath = null)
              } else {
                emitPickerResult(
                  requestId,
                  cancelled = false,
                  paths = staged,
                  batchDirPath = batchDir.absolutePath
                )
              }
            } catch (ex: Exception) {
              batchDir.deleteRecursively()
              emitPickerResult(
                requestId,
                cancelled = false,
                paths = emptyList(),
                batchDirPath = null,
                error = ex.message ?: "Failed to read selected files."
              )
            }
          }
        }
      } catch (ex: Exception) {
        emitPickerResult(
          requestId,
          cancelled = false,
          paths = emptyList(),
          batchDirPath = null,
          error = ex.message ?: "Could not open file picker."
        )
      }
    }
  }

  fun openFolderPicker(requestId: String) {
    runOnUiThread {
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }

      try {
        launchActivityForResult(intent) { result ->
          val treeUri = result?.data?.data
          if (result?.resultCode != Activity.RESULT_OK || treeUri == null) {
            emitPickerResult(requestId, cancelled = true, paths = emptyList(), batchDirPath = null)
            return@launchActivityForResult
          }

          ioExecutor.execute {
            val batchDir = File(cacheDir, "bookly_import_${UUID.randomUUID()}").apply { mkdirs() }
            try {
              val rootDocId = DocumentsContract.getTreeDocumentId(treeUri)
              val queue = ArrayDeque<Pair<String, Int>>()
              queue.add(rootDocId to 0)
              val staged = mutableListOf<String>()
              var fileIdx = 0

              val projection = arrayOf(
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE
              )

              while (queue.isNotEmpty()) {
                val (currentDocId, depth) = queue.removeFirst()
                if (depth > 8) continue

                val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
                  treeUri,
                  currentDocId
                )
                try {
                  contentResolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
                    val idCol = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                    val nameCol = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                    val mimeCol = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)

                    while (cursor.moveToNext()) {
                      if (idCol < 0 || cursor.isNull(idCol)) continue
                      val childDocId = cursor.getString(idCol)
                      val childName =
                        if (nameCol >= 0 && !cursor.isNull(nameCol)) cursor.getString(nameCol) else ""
                      val childMime =
                        if (mimeCol >= 0 && !cursor.isNull(mimeCol)) cursor.getString(mimeCol) else ""

                      if (childMime == DocumentsContract.Document.MIME_TYPE_DIR) {
                        if (
                          !childName.startsWith(".") &&
                          childName != "node_modules" &&
                          childName != "Android"
                        ) {
                          queue.add(childDocId to (depth + 1))
                        }
                        continue
                      }

                      val lowerName = childName.lowercase()
                      val isBookCandidate =
                        lowerName.endsWith(".pdf") ||
                          lowerName.endsWith(".epub") ||
                          childMime.equals("application/pdf", ignoreCase = true) ||
                          childMime.equals("application/epub+zip", ignoreCase = true)

                      if (isBookCandidate) {
                        val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, childDocId)
                        try {
                          stageDocumentUri(docUri, childName, childMime, batchDir, fileIdx)?.let {
                            staged.add(it)
                            fileIdx += 1
                          }
                        } catch (_: Exception) {
                          // Skip unreadable individual file
                        }
                      }
                    }
                  }
                } catch (_: Exception) {
                  // Skip unreadable directory entry
                }
              }

              if (staged.isEmpty()) {
                batchDir.deleteRecursively()
                emitPickerResult(requestId, cancelled = false, paths = emptyList(), batchDirPath = null)
              } else {
                emitPickerResult(
                  requestId,
                  cancelled = false,
                  paths = staged,
                  batchDirPath = batchDir.absolutePath
                )
              }
            } catch (ex: Exception) {
              batchDir.deleteRecursively()
              emitPickerResult(
                requestId,
                cancelled = false,
                paths = emptyList(),
                batchDirPath = null,
                error = ex.message ?: "Failed to scan selected folder."
              )
            }
          }
        }
      } catch (ex: Exception) {
        emitPickerResult(
          requestId,
          cancelled = false,
          paths = emptyList(),
          batchDirPath = null,
          error = ex.message ?: "Could not open folder picker."
        )
      }
    }
  }

  fun downloadBookFromUrl(requestId: String, rawUrl: String) {
    ioExecutor.execute {
      val trimmed = rawUrl.trim()
      if (trimmed.isEmpty()) {
        emitPickerResult(
          requestId,
          cancelled = false,
          paths = emptyList(),
          batchDirPath = null,
          error = "Please paste a book URL."
        )
        return@execute
      }

      val initialUrl = try {
        URL(trimmed)
      } catch (_: Exception) {
        emitPickerResult(
          requestId,
          cancelled = false,
          paths = emptyList(),
          batchDirPath = null,
          error = "Invalid URL format. Please enter a full http:// or https:// link."
        )
        return@execute
      }

      val scheme = initialUrl.protocol.lowercase()
      if (scheme != "http" && scheme != "https") {
        emitPickerResult(
          requestId,
          cancelled = false,
          paths = emptyList(),
          batchDirPath = null,
          error = "Only http:// and https:// URLs are supported."
        )
        return@execute
      }

      val maxBytes = 500L * 1024L * 1024L
      val batchDir = File(cacheDir, "bookly_import_${UUID.randomUUID()}").apply { mkdirs() }
      var conn: HttpURLConnection? = null

      try {
        var currentUrl = initialUrl
        var redirects = 0
        while (true) {
          val nextConn = (currentUrl.openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = false
            connectTimeout = 15_000
            readTimeout = 180_000
            requestMethod = "GET"
            setRequestProperty("User-Agent", "Mozilla/5.0 (compatible; BooklyMobile/0.1)")
          }
          conn = nextConn
          val status = nextConn.responseCode
          if (status in listOf(301, 302, 303, 307, 308)) {
            val location = nextConn.getHeaderField("Location")
            nextConn.disconnect()
            if (location.isNullOrBlank() || redirects >= 6) {
              throw Exception("Too many redirects while downloading file.")
            }
            currentUrl = URL(currentUrl, location)
            redirects += 1
            continue
          }
          if (status !in 200..299) {
            nextConn.disconnect()
            throw Exception("Failed to download file (HTTP $status).")
          }
          break
        }

        val activeConn = conn!!
        val declaredLen = activeConn.contentLengthLong
        if (declaredLen > maxBytes) {
          throw Exception("File is too large (maximum supported size is 500 MB).")
        }

        val contentDisposition = activeConn.getHeaderField("Content-Disposition") ?: ""
        val contentType = activeConn.contentType ?: ""
        var rawFileName: String? = null

        for (part in contentDisposition.split(";")) {
          val p = part.trim()
          if (p.startsWith("filename*=", ignoreCase = true)) {
            val v = p.substring("filename*=".length).trim('"')
            val afterQuote = v.substringAfter("''", v)
            rawFileName = try {
              URLDecoder.decode(afterQuote, "UTF-8")
            } catch (_: Exception) {
              afterQuote
            }
            break
          } else if (p.startsWith("filename=", ignoreCase = true)) {
            val v = p.substring("filename=".length).trim('"').trim()
            rawFileName = try {
              URLDecoder.decode(v, "UTF-8")
            } catch (_: Exception) {
              v
            }
          }
        }

        if (rawFileName.isNullOrBlank()) {
          val seg = currentUrl.path.substringAfterLast('/').trim()
          if (seg.isNotEmpty()) {
            rawFileName = try {
              URLDecoder.decode(seg, "UTF-8")
            } catch (_: Exception) {
              seg
            }
          }
        }

        val safeBase = (rawFileName ?: "Downloaded Book")
          .replace(Regex("[\\\\/:*?\"<>|\\u0000]"), "_")
          .trim()
          .ifEmpty { "Downloaded Book" }

        val slotDir = File(batchDir, "0").apply { mkdirs() }
        val tempFile = File(slotDir, safeBase)

        val headerProbe = ByteArray(1024)
        var headerLen = 0
        var totalBytes = 0L

        activeConn.inputStream.use { input ->
          FileOutputStream(tempFile).use { output ->
            val buf = ByteArray(64 * 1024)
            while (true) {
              val read = input.read(buf)
              if (read <= 0) break
              totalBytes += read
              if (totalBytes > maxBytes) {
                throw Exception("File exceeds maximum supported size (500 MB).")
              }
              if (headerLen < headerProbe.size) {
                val copyLen = minOf(headerProbe.size - headerLen, read)
                System.arraycopy(buf, 0, headerProbe, headerLen, copyLen)
                headerLen += copyLen
              }
              output.write(buf, 0, read)
            }
          }
        }

        if (headerLen < 4) {
          throw Exception("Downloaded file is empty or corrupted.")
        }

        val probeSlice = headerProbe.copyOf(headerLen)
        val probeLatin = String(probeSlice, Charsets.ISO_8859_1)
        val isPdf = probeLatin.contains("%PDF-")
        val isZip =
          probeSlice[0] == 0x50.toByte() &&
            probeSlice[1] == 0x4B.toByte() &&
            probeSlice[2] == 0x03.toByte() &&
            probeSlice[3] == 0x04.toByte()
        val lowerHint = "$safeBase $contentType ${currentUrl.path}".lowercase()
        val isEpub = isZip && (probeLatin.contains("application/epub+zip") || lowerHint.contains("epub"))

        if (!isPdf && !isEpub) {
          val trimmedAscii = probeLatin.trimStart().lowercase()
          if (trimmedAscii.startsWith("<!doctype html") || trimmedAscii.startsWith("<html")) {
            throw Exception("This URL returned a web page instead of a direct PDF or EPUB file.")
          }
          if (isZip) {
            throw Exception("This link points to a ZIP archive rather than an EPUB or PDF book.")
          }
          throw Exception("URL does not point to a valid PDF or EPUB file.")
        }

        val ext = if (isPdf) "pdf" else "epub"
        val finalFile =
          if (safeBase.lowercase().endsWith(".$ext")) {
            tempFile
          } else {
            val withExt = File(slotDir, "$safeBase.$ext")
            if (tempFile.renameTo(withExt)) withExt else tempFile
          }

        emitPickerResult(
          requestId,
          cancelled = false,
          paths = listOf(finalFile.absolutePath),
          batchDirPath = batchDir.absolutePath
        )
      } catch (ex: Exception) {
        batchDir.deleteRecursively()
        emitPickerResult(
          requestId,
          cancelled = false,
          paths = emptyList(),
          batchDirPath = null,
          error = ex.message ?: "Failed to download book from URL."
        )
      } finally {
        conn?.disconnect()
      }
    }
  }
}
