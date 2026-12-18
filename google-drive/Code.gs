/**
 * TOEIC Learning Center — Google Drive 雲端資料庫同步腳本 (Google Apps Script)
 *
 * 功能：自動在您的 Google 雲端硬碟建立「TOEIC Learning Center」資料夾，
 * 並以 toeic-learning-db.json 跨裝置同步 Android 平板、iPhone 與 MacBook 的學習進度。
 *
 * 部署步驟（免費、免設定 Google Cloud OAuth）：
 * 1. 前往 https://script.google.com 點擊「新專案」。
 * 2. 將本檔案所有程式碼貼上並儲存（命名為 TOEIC Drive Sync）。
 * 3. （建議）修改下方 SYNC_TOKEN 為您自己的密碼，或留空。
 * 4. 點擊右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」：
 *    - 執行身分：我 (Me)
 *    - 誰可以存取：所有人 (Anyone)（已透過 SYNC_TOKEN 保護存取）
 * 5. 複製產生的「網頁應用程式網址」(https://script.google.com/macros/s/.../exec)，
 *    貼到手機 / 平板 / MacBook 的 TOEIC 學習中心 →「設定」→「Google 雲端硬碟同步」即可！
 */

const FOLDER_NAME = 'TOEIC Learning Center';
const DB_FILE_NAME = 'toeic-learning-db.json';
// 可自訂同步密鑰（留空則不驗證，建議設定例如 'my-toeic-2027' 並在 App 設定頁填入相同密鑰）
const SYNC_TOKEN = '';

function getOrCreateFolder_() {
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(FOLDER_NAME);
}

function getOrCreateDbFile_(folder) {
  const files = folder.getFilesByName(DB_FILE_NAME);
  if (files.hasNext()) {
    return files.next();
  }
  const initialData = JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      profile: null,
      settings: null,
      personalVocabulary: [],
      progress: [],
      dailyAssignments: [],
      reviewLogs: [],
      mistakes: [],
    },
    null,
    2,
  );
  return folder.createFile(DB_FILE_NAME, initialData, MimeType.PLAIN_TEXT);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function doGet(e) {
  try {
    const token = (e && e.parameter && e.parameter.token) || '';
    if (SYNC_TOKEN && token !== SYNC_TOKEN) {
      return jsonResponse_({ ok: false, error: '同步密鑰不正確 (Invalid token)' });
    }
    const folder = getOrCreateFolder_();
    const file = getOrCreateDbFile_(folder);
    const content = file.getBlob().getDataAsString('UTF-8');
    const data = content ? JSON.parse(content) : null;
    return jsonResponse_({
      ok: true,
      folderName: FOLDER_NAME,
      folderUrl: folder.getUrl(),
      fileName: DB_FILE_NAME,
      updatedAt: file.getLastUpdated().toISOString(),
      data: data,
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const token = body.token || (e && e.parameter && e.parameter.token) || '';
    if (SYNC_TOKEN && token !== SYNC_TOKEN) {
      return jsonResponse_({ ok: false, error: '同步密鑰不正確 (Invalid token)' });
    }

    const folder = getOrCreateFolder_();
    const file = getOrCreateDbFile_(folder);

    if (body.action === 'pull') {
      const content = file.getBlob().getDataAsString('UTF-8');
      return jsonResponse_({
        ok: true,
        folderName: FOLDER_NAME,
        folderUrl: folder.getUrl(),
        fileName: DB_FILE_NAME,
        updatedAt: file.getLastUpdated().toISOString(),
        data: content ? JSON.parse(content) : null,
      });
    }

    if (!body.data) {
      return jsonResponse_({ ok: false, error: '缺少同步資料 (Missing data)' });
    }

    file.setContent(JSON.stringify(body.data, null, 2));
    return jsonResponse_({
      ok: true,
      folderName: FOLDER_NAME,
      folderUrl: folder.getUrl(),
      fileName: DB_FILE_NAME,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
