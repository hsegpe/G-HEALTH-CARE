// =========================================================================
// G-HEALTH CARE PT. GRAHA PRIMA ENERGY — AUTO-SYNC 2 ARAH (WEBSITE <-> SHEETS)
// Spreadsheet Database: G-HEALTH CARE
// Cara Pasang (1x saja):
// 1. Buka Spreadsheet > Extensions (Ekstensi) > Apps Script
// 2. Hapus kode lama, paste seluruh kode ini, lalu klik Save (ikon disket)
// 3. Klik Deploy > New deployment > Type: Web app
//    - Execute as: Me
//    - Who has access: Anyone (Siapa saja)
// 4. Klik Deploy > Authorize access > salin Web App URL (/exec) ke Website
// =========================================================================

var SPREADSHEET_ID = '1dLDsoTJG7SdsyrypXXW7JQTeCwHKpmIteq_bmb2CxzM';

var SHEET_SCHEMAS = [
  {
    name: 'Daftar_Karyawan',
    key: 'employees',
    headers: ['Nik', 'Nama', 'Jobsite', 'Dept', 'Position', 'Phone', 'Mess / Non Mess', 'Status'],
    fields:  ['nik', 'name', 'jobsite', 'dept', 'position', 'phone', 'mess_status', 'status']
  },
  {
    name: 'Health_Records',
    key: 'records',
    headers: ['NIK', 'Nama', 'Jobsite', 'Phone', 'Dept', 'Date', 'BP', 'Spo2', 'Keluhan', 'Diagnosis', 'Treatment', 'Treatment_detail', 'Medicine', 'Status', 'Doctor', 'Paramedis', 'Notes'],
    fields:  ['nik', 'name', 'jobsite', 'phone', 'dept', 'date', 'bp', 'spo2', 'keluhan', 'diagnosis', 'treatment', 'treatment_detail', 'medicine', 'status', 'doctor', 'paramedic', 'notes']
  },
  {
    name: 'Control_Schedule',
    key: 'schedules',
    headers: ['Nama', 'Phone', 'Dept', 'Type', 'Date', 'Time', 'Doctor', 'Room', 'Status'],
    fields:  ['name', 'phone', 'dept', 'type', 'date', 'time', 'doctor', 'room', 'status']
  },
  {
    name: 'Health_Monitoring',
    key: 'monitoring',
    headers: ['Name', 'Phone', 'Dept', 'Condition', 'Sys', 'Dia', 'Glucose', 'HR', 'Updated', 'Risk', 'Note'],
    fields:  ['name', 'phone', 'dept', 'condition', 'sys', 'dia', 'glucose', 'hr', 'updated', 'risk', 'note']
  },
  {
    name: 'Reminders_WA',
    key: 'reminders',
    headers: ['Title', 'Patient_name', 'WA_number', 'Category', 'Due', 'Priority', 'Done', 'Notified'],
    fields:  ['title', 'patient_name', 'wa_number', 'category', 'due', 'priority', 'done', 'notified']
  },
  {
    name: 'Stok_Obat_Alkes',
    key: 'pharmacy',
    headers: ['Name', 'Category', 'Stock', 'Unit', 'Min_stock', 'Expiry_date'],
    fields:  ['name', 'category', 'stock', 'unit', 'min_stock', 'expiry_date']
  },
  {
    name: 'Pengawasan_Risiko_Tinggi',
    key: 'highRisk',
    headers: ['NIK', 'Nama', 'Jobsite', 'Dept', 'Phone', 'Kategori_Penyakit', 'Detail_Penyakit', 'Penanganan', 'Frekuensi_Kontrol', 'Jadwal_Kontrol', 'Status_Kontrol', 'Dokter', 'Catatan'],
    fields:  ['nik', 'name', 'jobsite', 'dept', 'phone', 'category', 'disease_detail', 'treatment', 'frequency', 'next_control', 'status', 'doctor', 'notes']
  },
  {
    name: 'Laporan_Mess',
    key: 'messReports',
    headers: ['ID', 'Tanggal', 'Jam', 'Nama', 'Departemen', 'No_WA', 'Lokasi_Mess', 'Keluhan', 'Urgensi', 'Status', 'Paramedis', 'Arahan', 'Catatan_Respon'],
    fields:  ['id', 'date', 'time', 'name', 'dept', 'phone', 'mess_location', 'complaint', 'urgency', 'status', 'paramedic', 'action_type', 'response_note']
  }
];

function getTargetSpreadsheet_() {
  try {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (e) {
    return SpreadsheetApp.getActiveSpreadsheet();
  }
}

function formatCellValue_(val, header) {
  if (val instanceof Date) {
    var h = String(header || '').toLowerCase();
    if (h === 'time' || h === 'jam') return Utilities.formatDate(val, 'Asia/Jakarta', 'HH:mm');
    return Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  return val;
}

// 1. WEBSITE -> GOOGLE SHEETS (Otomatis saat ada perubahan di Website)
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = getTargetSpreadsheet_();

    // Mode khusus: Simpan Pengaturan Email & WA Klinik secara permanen di server Apps Script
    if (payload.action === 'save_mess_config') {
      var props = PropertiesService.getScriptProperties();
      props.setProperty('MESS_NOTIFY_EMAIL', String(payload.email || '').trim());
      props.setProperty('MESS_CLINIC_WA', String(payload.wa || '').trim());
      props.setProperty('LAST_UPDATED', String(Date.now()));
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'ok', mode: 'save_mess_config', updatedAt: Date.now() }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Mode khusus: Laporan Sakit Mess dari pekerja (Scan QR tanpa login) + Email Notifikasi Klinik
    if (payload.action === 'mess_report' && payload.report) {
      var r = payload.report;
      var props = PropertiesService.getScriptProperties();
      var messSchema = SHEET_SCHEMAS.filter(function(sc) { return sc.name === 'Laporan_Mess'; })[0];
      var mSheet = ss.getSheetByName('Laporan_Mess') || ss.insertSheet('Laporan_Mess');
      if (mSheet.getLastRow() === 0) {
        mSheet.getRange(1, 1, 1, messSchema.headers.length).setValues([messSchema.headers])
          .setBackground('#0D9488').setFontColor('#FFFFFF').setFontWeight('bold');
        mSheet.setFrozenRows(1);
      }
      var newRow = messSchema.fields.map(function(f) { return r[f] === undefined || r[f] === null ? '' : r[f]; });
      mSheet.appendRow(newRow);
      props.setProperty('LAST_UPDATED', String(Date.now()));
      var targetEmail = String(payload.notify_email || props.getProperty('MESS_NOTIFY_EMAIL') || '').trim();
      if (targetEmail && targetEmail.indexOf('@') > 0) {
        try {
          MailApp.sendEmail({
            to: targetEmail,
            subject: '[G-Health Care] Laporan Sakit Mess (' + (r.urgency || 'Biasa') + ') — ' + (r.name || 'Karyawan'),
            body: 'NOTIFIKASI LAPORAN SAKIT MESS GPE\n' +
                  '======================================\n' +
                  'Waktu      : ' + (r.date || '') + ' ' + (r.time || '') + '\n' +
                  'Nama       : ' + (r.name || '-') + '\n' +
                  'Departemen : ' + (r.dept || '-') + '\n' +
                  'No. WA     : ' + (r.phone || '-') + '\n' +
                  'Lokasi Mess: ' + (r.mess_location || '-') + '\n' +
                  'Urgensi    : ' + (r.urgency || 'Biasa') + '\n' +
                  'Keluhan    : ' + (r.complaint || '-') + '\n\n' +
                  'Silakan buka menu Tanggap Mess di Website G-Health Care untuk mengirim arahan tindakan (Datang ke Klinik / Tim Medik ke Lokasi Mess).'
          });
        } catch (mailErr) { /* ignore mail quota/permission errors */ }
      }
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'ok', mode: 'mess_report', updatedAt: Date.now() }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    SHEET_SCHEMAS.forEach(function(schema) {
      var list = payload[schema.key];
      if (!Array.isArray(list)) return;

      var sheet = ss.getSheetByName(schema.name) || ss.insertSheet(schema.name);
      var rows = [schema.headers];
      list.forEach(function(obj) {
        rows.push(schema.fields.map(function(field) {
          var v = obj[field];
          if (field === 'mess_status' && (v === undefined || v === null || v === '')) {
            v = obj['Mess / Non Mess'] || obj['blood_type'] || '';
          }
          if (field === 'jobsite' && (v === undefined || v === null || v === '')) {
            v = obj['Jobsite'] || obj['Site'] || '';
          }
          if (v === undefined || v === null) return '';
          return v;
        }));
      });

      sheet.clearContents();
      sheet.getRange(1, 1, rows.length, schema.headers.length).setValues(rows);
      sheet.getRange(1, 1, 1, schema.headers.length)
        .setBackground('#0D9488')
        .setFontColor('#FFFFFF')
        .setFontWeight('bold');
      sheet.setFrozenRows(1);
    });

    PropertiesService.getScriptProperties().setProperty('LAST_UPDATED', String(Date.now()));
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', updatedAt: Date.now() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

// 2. GOOGLE SHEETS -> WEBSITE (Otomatis ditarik oleh Website secara berkala & saat dibuka)
function doGet(e) {
  try {
    var ss = getTargetSpreadsheet_();
    var props = PropertiesService.getScriptProperties();
    var result = {
      status: 'ok',
      spreadsheetId: SPREADSHEET_ID,
      updatedAt: Number(props.getProperty('LAST_UPDATED') || Date.now()),
      messConfig: {
        email: props.getProperty('MESS_NOTIFY_EMAIL') || '',
        wa: props.getProperty('MESS_CLINIC_WA') || ''
      }
    };

    SHEET_SCHEMAS.forEach(function(schema) {
      var sh = ss.getSheetByName(schema.name);
      if (!sh || sh.getLastRow() < 2) {
        result[schema.key] = [];
        return;
      }
      var values = sh.getDataRange().getValues();
      var headers = values[0].map(function(h) { return String(h).trim(); });
      var out = [];
      for (var i = 1; i < values.length; i++) {
        var row = values[i];
        var isEmpty = row.every(function(c) { return c === '' || c === null || c === undefined; });
        if (isEmpty) continue;
        var obj = {};
        for (var j = 0; j < headers.length; j++) {
          if (headers[j]) {
            obj[headers[j]] = formatCellValue_(row[j], headers[j]);
          }
        }
        out.push(obj);
      }
      result[schema.key] = out;
    });

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Trigger otomatis saat sel diedit manual di Spreadsheet
function onEdit(e) {
  PropertiesService.getScriptProperties().setProperty('LAST_UPDATED', String(Date.now()));
}
