import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Form,
  ProgressBar,
  Row,
  Spinner,
  Table,
} from "react-bootstrap";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import html2pdf from "html2pdf.js";
import {
  FaDownload,
  FaEdit,
  FaFileExcel,
  FaFilePdf,
  FaEye,
  FaPlus,
  FaSave,
  FaTimes,
  FaTrash,
  FaUpload,
} from "react-icons/fa";
import "./AdminVegetableReport.css";
import "../../assets/css/MainDashBoard.css";

const API_BASE =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api";
const CENTERS_URL = `${API_BASE}/get-centers/`;
const COMPONENTS_URL = `${API_BASE}/component-list/`;
const REPORT_URL = `${API_BASE}/flower-monthly-report/`;

const MONTHS = [
  "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून",
  "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
];

const INPUT_FIELDS = [
  { key: "previous_year_total_covered_area", label: "पिछले वर्ष तक कुल आच्छादित क्षेत्रफल" },
  { key: "current_month_sown_area", label: "वर्तमान माह बुवाई" },
  { key: "previous_month_sown_area", label: "गत माह तक बुवाई" },
  { key: "damaged_area", label: "क्षतिग्रस्त क्षेत्रफल" },
  { key: "current_month_spike_or_cut_flower_production", label: "वर्तमान स्पाइक / कट फ्लॉवर" },
  { key: "previous_month_spike_or_cut_flower_production", label: "गत माह स्पाइक / कट फ्लॉवर" },
  { key: "current_month_loose_flower_production", label: "वर्तमान लूज फ्लॉवर" },
  { key: "previous_month_loose_flower_production", label: "गत माह लूज फ्लॉवर" },
];

const FLOWER_HEADERS = [
  "पिछले वर्ष तक कुल आच्छादित क्षेत्रफल (3)",
  "वर्तमान माह बुवाई (4)",
  "गत माह तक बुवाई (5)",
  "क्षतिग्रस्त क्षेत्रफल (7)",
  "वर्तमान स्पाइक (9)",
  "गत माह स्पाइक (10)",
  "वर्तमान लूज (12)",
  "गत माह लूज (13)",
];

const EXPORT_GROUPS = [
  { label: "क्र.सं.", colspan: 1 },
  { label: "पुष्प", colspan: 1 },
  { label: "केंद्र", colspan: 1 },
  { label: "प्रभारी का नाम", colspan: 1 },
  { label: "क्षेत्रफल", colspan: 4, subHeaders: FLOWER_HEADERS.slice(0, 4) },
  { label: "उत्पादन", colspan: 4, subHeaders: FLOWER_HEADERS.slice(4) },
  { label: "टिप्पणी", colspan: 1 },
  { label: "माह", colspan: 1 },
  { label: "वित्तीय वर्ष", colspan: 1 },
];

const getCurrentFinancialYear = () => {
  const date = new Date();
  const startYear =
    date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}-${startYear + 1}`;
};

const getItems = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];

const readResponse = async (response) => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const getErrorMessage = (data, fallback) => {
  if (typeof data === "string" && data.trim()) return data;
  if (data?.detail || data?.error || data?.message) {
    return data.detail || data.error || data.message;
  }
  if (data && typeof data === "object") {
    const messages = Object.values(data)
      .flat()
      .filter((value) => typeof value === "string" && value.trim());
    if (messages.length) return messages.join(" ");
  }
  return fallback;
};

const formatNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "0.00";
};

const normalize = (value) => String(value ?? "").trim().toLocaleLowerCase();

const createDraft = (component) => ({
  key: component.id,
  flower: component.sub_investment_name,
  ...Object.fromEntries(INPUT_FIELDS.map(({ key }) => [key, ""])),
  remarks: "",
});

const readCellText = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if (value.result !== undefined) return String(value.result).trim();
    if (value.text !== undefined) return String(value.text).trim();
  }
  return String(value).trim();
};

const validateNumericValue = (value, label) => {
  const number = Number(value);
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === "" ||
    !Number.isFinite(number) ||
    number < 0
  ) {
    throw new Error(`${label} में शून्य या उससे अधिक संख्या दर्ज करें।`);
  }
  return number.toFixed(2);
};

const AdminFlowerReport = () => {
  const [centers, setCenters] = useState([]);
  const [components, setComponents] = useState([]);
  const [records, setRecords] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [selectedCenter, setSelectedCenter] = useState("");
  const [entryMonth, setEntryMonth] = useState("");
  const [entryFinancialYear, setEntryFinancialYear] = useState(getCurrentFinancialYear);
  const [prabhariName, setPrabhariName] = useState("");
  const [filterCenter, setFilterCenter] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterFlower, setFilterFlower] = useState("");
  const [viewMode, setViewMode] = useState("entry");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [uploadPreview, setUploadPreview] = useState([]);
  const [uploadErrors, setUploadErrors] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({
    completedRows: 0,
    totalRows: 0,
  });
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const fileInputRef = useRef(null);

  const financialYearOptions = useMemo(() => {
    const currentStart = Number(getCurrentFinancialYear().slice(0, 4));
    return Array.from({ length: 6 }, (_, index) => {
      const start = currentStart - 3 + index;
      return `${start}-${start + 1}`;
    });
  }, []);
  const uploadProgressPercent = uploadProgress.totalRows
    ? Math.round((uploadProgress.completedRows / uploadProgress.totalRows) * 100)
    : 0;
  const isTemplateDownloadEnabled = Boolean(
    selectedCenter &&
    entryFinancialYear &&
    entryMonth &&
    String(prabhariName || "").trim(),
  );

  const loadRecords = useCallback(async () => {
    const response = await fetch(REPORT_URL);
    const data = await readResponse(response);
    if (!response.ok) {
      throw new Error(getErrorMessage(data, "पुष्प रिपोर्ट प्राप्त नहीं हो सकी।"));
    }
    setRecords(getItems(data));
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitialData = async () => {
      setLoading(true);
      const [centersResult, componentsResult, recordsResult] =
        await Promise.allSettled([
          fetch(CENTERS_URL).then(async (response) => {
            const data = await readResponse(response);
            if (!response.ok) {
              throw new Error(getErrorMessage(data, "केंद्रों की सूची प्राप्त नहीं हो सकी।"));
            }
            return Array.isArray(data?.data) ? data.data : getItems(data);
          }),
          fetch(COMPONENTS_URL).then(async (response) => {
            const data = await readResponse(response);
            if (!response.ok) {
              throw new Error(getErrorMessage(data, "पुष्पों की सूची प्राप्त नहीं हो सकी।"));
            }
            return getItems(data)
              .filter((item) => item.investment_name === "पुष्प")
              .sort((first, second) => Number(first.id) - Number(second.id));
          }),
          fetch(REPORT_URL).then(async (response) => {
            const data = await readResponse(response);
            if (!response.ok) {
              throw new Error(getErrorMessage(data, "पुष्प रिपोर्ट प्राप्त नहीं हो सकी।"));
            }
            return getItems(data);
          }),
        ]);
      if (!active) return;

      const errors = [];
      if (centersResult.status === "fulfilled") {
        setCenters(centersResult.value);
      } else {
        console.error("loadFlowerCenters:", centersResult.reason);
        errors.push(centersResult.reason.message || "केंद्रों की सूची प्राप्त नहीं हो सकी।");
      }
      if (componentsResult.status === "fulfilled") {
        setComponents(componentsResult.value);
        setDrafts(componentsResult.value.map(createDraft));
      } else {
        console.error("loadFlowerComponents:", componentsResult.reason);
        errors.push(componentsResult.reason.message || "पुष्पों की सूची प्राप्त नहीं हो सकी।");
      }
      if (recordsResult.status === "fulfilled") {
        setRecords(recordsResult.value);
      } else {
        console.error("loadFlowerReports:", recordsResult.reason);
        errors.push(recordsResult.reason.message || "पुष्प रिपोर्ट प्राप्त नहीं हो सकी।");
      }
      if (errors.length) setMessage({ type: "danger", text: errors.join(" ") });
      setLoading(false);
    };

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  const filteredRecords = useMemo(
    () =>
      records.filter(
        (record) =>
          (!filterCenter || record.center_name === filterCenter) &&
          (!filterMonth || record.month === filterMonth) &&
          (!filterYear || record.financial_year === filterYear) &&
          (!filterFlower || record.flower === filterFlower),
      ),
    [filterCenter, filterMonth, filterYear, filterFlower, records],
  );

  const updateDraft = (key, field, value) => {
    setDrafts((current) =>
      current.map((draft) => (draft.key === key ? { ...draft, [field]: value } : draft)),
    );
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!selectedCenter || !entryMonth || !prabhariName.trim()) {
      setMessage({
        type: "danger",
        text: "केंद्र, माह और प्रभारी का नाम भरना आवश्यक है।",
      });
      return;
    }
    if (!drafts.length) {
      setMessage({ type: "danger", text: "पुष्पों की सूची उपलब्ध नहीं है।" });
      return;
    }

    let payloads;
    try {
      payloads = drafts.map((draft) => ({
        center_name: selectedCenter,
        flower: draft.flower,
        ...Object.fromEntries(
          INPUT_FIELDS.map(({ key, label }) => [
            key,
            validateNumericValue(draft[key], label),
          ]),
        ),
        remarks: String(draft.remarks || "").trim(),
        financial_year: entryFinancialYear,
        month: entryMonth,
        prabhari_ka_naam: prabhariName.trim(),
      }));
    } catch (error) {
      setMessage({ type: "danger", text: error.message });
      return;
    }

    setSubmitting(true);
    const failures = [];
    const succeeded = [];
    for (const payload of payloads) {
      try {
        const response = await fetch(REPORT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await readResponse(response);
        if (!response.ok) {
          throw new Error(getErrorMessage(data, "प्रविष्टि सेव नहीं हो सकी।"));
        }
        succeeded.push(payload.flower);
      } catch (error) {
        console.error("createFlowerReport:", error);
        failures.push(`${payload.flower}: ${error.message || "सेव नहीं हुआ"}`);
      }
    }
    if (succeeded.length) {
      setDrafts(components.map(createDraft));
      try {
        await loadRecords();
      } catch (error) {
        console.error("reloadFlowerReports:", error);
        failures.push(error.message || "सेव की गई रिपोर्ट फिर से प्राप्त नहीं हो सकी।");
      }
    }
    setMessage({
      type: failures.length ? (succeeded.length ? "warning" : "danger") : "success",
      text: failures.length
        ? `${succeeded.length} प्रविष्टि सेव हुई। ${failures.join(" ")}`
        : `${succeeded.length} पुष्प प्रविष्टि सफलतापूर्वक सेव हुई।`,
    });
    setSubmitting(false);
  };

  const downloadTemplate = async () => {
    if (!isTemplateDownloadEnabled) return;

    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("पुष्प टेम्पलेट", {
        views: [{ state: "frozen", ySplit: 4 }],
      });
      worksheet.mergeCells("A1:K1");
      worksheet.getCell("A1").value = "पुष्प रिपोर्ट अपलोड टेम्पलेट";
      worksheet.getCell("A1").font = { bold: true, size: 14 };
      worksheet.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
      worksheet.getRow(1).height = 28;

      const metadata = [
        ["केंद्र", selectedCenter],
        ["प्रभारी का नाम", prabhariName],
        ["माह", entryMonth],
        ["वित्तीय वर्ष", entryFinancialYear],
      ];
      metadata.forEach(([label, value], index) => {
        const labelCell = worksheet.getRow(2).getCell(index * 2 + 1);
        const valueCell = worksheet.getRow(2).getCell(index * 2 + 2);
        labelCell.value = label;
        valueCell.value = value || "";
        [labelCell, valueCell].forEach((cell) => {
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          cell.border = {
            top: { style: "thin" }, bottom: { style: "thin" },
            left: { style: "thin" }, right: { style: "thin" },
          };
        });
        labelCell.font = { bold: true };
        labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E6E6" } };
        valueCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } };
      });
      worksheet.getRow(2).height = 30;

      worksheet.mergeCells("A3:A4");
      worksheet.mergeCells("B3:B4");
      worksheet.mergeCells("C3:F3");
      worksheet.mergeCells("G3:J3");
      worksheet.mergeCells("K3:K4");
      worksheet.getCell("A3").value = "क्र.सं.";
      worksheet.getCell("B3").value = "पुष्प";
      worksheet.getCell("C3").value = "क्षेत्रफल";
      worksheet.getCell("G3").value = "उत्पादन";
      worksheet.getCell("K3").value = "टिप्पणी";
      FLOWER_HEADERS.forEach((header, index) => {
        worksheet.getRow(4).getCell(index + 3).value = header;
      });
      [3, 4].forEach((rowNumber) => {
        const row = worksheet.getRow(rowNumber);
        for (let column = 1; column <= 11; column += 1) {
          const cell = row.getCell(column);
          cell.font = { bold: true, size: 10 };
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          cell.border = {
            top: { style: "thin" }, bottom: { style: "thin" },
            left: { style: "thin" }, right: { style: "thin" },
          };
        }
      });
      worksheet.getRow(3).height = 26;
      worksheet.getRow(4).height = 48;
      components.forEach((component, index) => {
        const row = worksheet.getRow(index + 5);
        [
          index + 1,
          component.sub_investment_name,
          "", "", "", "", "", "", "", "", "",
        ].forEach((value, cellIndex) => {
          const cell = row.getCell(cellIndex + 1);
          cell.value = value;
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          cell.border = {
            top: { style: "thin" }, bottom: { style: "thin" },
            left: { style: "thin" }, right: { style: "thin" },
          };
        });
      });
      worksheet.columns = [
        { width: 9 }, { width: 24 }, ...Array(8).fill({ width: 22 }), { width: 26 },
      ];
      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        "पुष्प_रिपोर्ट_टेम्पलेट.xlsx",
      );
    } catch (error) {
      console.error("downloadFlowerTemplate:", error);
      setMessage({ type: "danger", text: "एक्सेल टेम्पलेट बनाने में त्रुटि हुई।" });
    }
  };

  const parseExcelFile = async (file) => {
    setUploadPreview([]);
    setUploadErrors([]);
    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const worksheet = workbook.worksheets[0];
      if (!worksheet) throw new Error("एक्सेल फाइल में कोई शीट नहीं मिली।");

      const metadataRow = worksheet.getRow(2);
      const metadata = {
        centerName: readCellText(metadataRow.getCell(2).value),
        prabhari: readCellText(metadataRow.getCell(4).value),
        month: readCellText(metadataRow.getCell(6).value),
        financialYear: readCellText(metadataRow.getCell(8).value),
      };
      if (!selectedCenter) throw new Error("अपलोड से पहले केंद्र चुनें।");
      if (!metadata.centerName || !metadata.prabhari || !metadata.month || !metadata.financialYear) {
        throw new Error("टेम्पलेट में केंद्र, प्रभारी का नाम, माह और वित्तीय वर्ष भरें।");
      }
      if (normalize(metadata.centerName) !== normalize(selectedCenter)) {
        throw new Error(`टेम्पलेट का केंद्र "${metadata.centerName}" चयनित केंद्र से मेल नहीं खाता।`);
      }
      if (!MONTHS.includes(metadata.month)) {
        throw new Error(`टेम्पलेट में दिया गया माह मान्य नहीं है: ${metadata.month}`);
      }
      if (!/^\d{4}-\d{4}$/.test(metadata.financialYear)) {
        throw new Error("वित्तीय वर्ष YYYY-YYYY प्रारूप में भरें।");
      }

      const componentMap = new Map(
        components.map((component) => [
          normalize(component.sub_investment_name),
          component.sub_investment_name,
        ]),
      );
      const preview = [];
      const errors = [];
      worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        if (rowNumber <= 4) return;
        const flowerInput = readCellText(row.getCell(2).value);
        if (!flowerInput) {
          errors.push(`पंक्ति ${rowNumber}: पुष्प का नाम नहीं है।`);
          return;
        }
        const flower = componentMap.get(normalize(flowerInput));
        if (!flower) {
          errors.push(`पंक्ति ${rowNumber}: "${flowerInput}" component-list में नहीं मिला।`);
          return;
        }
        try {
          const numericValues = Object.fromEntries(
            INPUT_FIELDS.map(({ key, label }, index) => [
              key,
              validateNumericValue(row.getCell(index + 3).value, label),
            ]),
          );
          preview.push({
            ...metadata,
            flower,
            ...numericValues,
            remarks: readCellText(row.getCell(11).value),
            rowNumber,
          });
        } catch (error) {
          errors.push(`पंक्ति ${rowNumber}: ${error.message}`);
        }
      });
      const uploadedFlowers = new Set(preview.map((row) => normalize(row.flower)));
      const missingFlowers = components
        .map((component) => component.sub_investment_name)
        .filter((flower) => !uploadedFlowers.has(normalize(flower)));
      if (missingFlowers.length) {
        errors.push(`इन पुष्पों की पंक्ति टेम्पलेट में नहीं है: ${missingFlowers.join(", ")}`);
      }
      if (!preview.length && !errors.length) errors.push("एक्सेल फाइल में कोई मान्य डेटा नहीं मिला।");
      setUploadPreview(preview);
      setUploadErrors(errors);
    } catch (error) {
      console.error("parseFlowerExcel:", error);
      setUploadErrors([error.message || "एक्सेल फाइल पढ़ने में त्रुटि हुई।"]);
    }
  };

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    setUploadPreview([]);
    setUploadErrors([]);
    if (file) await parseExcelFile(file);
  };

  const handleBulkUpload = async () => {
    if (!selectedCenter || !uploadPreview.length || uploadErrors.length) return;
    setUploading(true);
    setMessage({ type: "", text: "" });
    setUploadProgress({ completedRows: 0, totalRows: uploadPreview.length });
    const failures = [];
    let succeeded = 0;
    for (const [index, row] of uploadPreview.entries()) {
      const payload = {
        center_name: row.centerName,
        flower: row.flower,
        ...Object.fromEntries(INPUT_FIELDS.map(({ key }) => [key, row[key]])),
        remarks: row.remarks,
        financial_year: row.financialYear,
        month: row.month,
        prabhari_ka_naam: row.prabhari,
      };
      try {
        const response = await fetch(REPORT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await readResponse(response);
        if (!response.ok) throw new Error(getErrorMessage(data, "प्रविष्टि सेव नहीं हो सकी।"));
        succeeded += 1;
      } catch (error) {
        console.error("bulkUploadFlowerReport:", error);
        failures.push(`${row.flower}: ${error.message || "सेव नहीं हुआ"}`);
      }
      setUploadProgress({
        completedRows: index + 1,
        totalRows: uploadPreview.length,
      });
    }
    setUploading(false);
    if (succeeded) {
      setUploadPreview([]);
      setUploadErrors([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      try {
        await loadRecords();
      } catch (error) {
        failures.push(error.message || "सेव की गई रिपोर्ट फिर से प्राप्त नहीं हो सकी।");
      }
    }
    setMessage({
      type: failures.length ? (succeeded ? "warning" : "danger") : "success",
      text: failures.length
        ? `${succeeded} प्रविष्टि सेव हुई। ${failures.join(" ")}`
        : `${succeeded} पुष्प प्रविष्टि सफलतापूर्वक सेव हुई।`,
    });
  };

  const startEditing = (record) => {
    setEditingId(record.id);
    setEditingRecord({ ...record });
  };

  const handleUpdate = async (record) => {
    if (!record?.id || !editingRecord) return;
    setSubmitting(true);
    try {
      const payload = {
        id: record.id,
        ...Object.fromEntries(
          INPUT_FIELDS.map(({ key, label }) => [
            key,
            validateNumericValue(editingRecord[key], label),
          ]),
        ),
        remarks: String(editingRecord.remarks || "").trim(),
      };
      const response = await fetch(REPORT_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(getErrorMessage(data, "प्रविष्टि अपडेट नहीं हो सकी।"));
      setEditingId(null);
      setEditingRecord(null);
      setMessage({ type: "success", text: "प्रविष्टि सफलतापूर्वक अपडेट हुई।" });
      await loadRecords();
    } catch (error) {
      console.error("updateFlowerReport:", error);
      setMessage({ type: "danger", text: error.message || "प्रविष्टि अपडेट नहीं हो सकी।" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`चुनी गई ${selectedIds.length} प्रविष्टि हटाएं?`)) return;
    setSubmitting(true);
    try {
      const response = await fetch(REPORT_URL, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(getErrorMessage(data, "प्रविष्टियां हटाई नहीं जा सकीं।"));
      setSelectedIds([]);
      setMessage({ type: "success", text: "चुनी गई प्रविष्टियां हटा दी गईं।" });
      await loadRecords();
    } catch (error) {
      console.error("deleteFlowerReports:", error);
      setMessage({ type: "danger", text: error.message || "प्रविष्टियां हटाई नहीं जा सकीं।" });
    } finally {
      setSubmitting(false);
    }
  };

  const exportRows = useMemo(
    () =>
      filteredRecords.map((record, index) => [
        index + 1,
        record.flower || "",
        record.center_name || "",
        record.prabhari_ka_naam || "",
        ...INPUT_FIELDS.map(({ key }) => formatNumber(record[key])),
        record.remarks || "",
        record.month || "",
        record.financial_year || "",
      ]),
    [filteredRecords],
  );

  const exportToExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("पुष्प प्रविष्टियां", {
        views: [{ state: "frozen", ySplit: 2 }],
      });
      worksheet.columns = [
        { width: 9 }, { width: 20 }, { width: 20 }, { width: 22 },
        ...Array(8).fill({ width: 22 }), { width: 24 }, { width: 14 }, { width: 16 },
      ];
      worksheet.pageSetup = {
        paperSize: 9,
        orientation: "landscape",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      };
      const styleHeader = (cell) => {
        cell.font = { bold: true, color: { argb: "FF1A2A5C" }, size: 10 };
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } };
        cell.border = {
          top: { style: "thin" }, bottom: { style: "thin" },
          left: { style: "thin" }, right: { style: "thin" },
        };
      };
      let column = 1;
      EXPORT_GROUPS.forEach((group) => {
        const cell = worksheet.getRow(1).getCell(column);
        cell.value = group.label;
        styleHeader(cell);
        if (group.subHeaders) {
          worksheet.mergeCells(1, column, 1, column + group.colspan - 1);
        } else {
          worksheet.mergeCells(1, column, 2, column);
        }
        column += group.colspan;
      });
      let subColumn = 1;
      EXPORT_GROUPS.forEach((group) => {
        if (group.subHeaders) {
          group.subHeaders.forEach((header) => {
            const cell = worksheet.getRow(2).getCell(subColumn++);
            cell.value = header;
            styleHeader(cell);
          });
        } else {
          subColumn += group.colspan;
        }
      });
      worksheet.getRow(1).height = 32;
      worksheet.getRow(2).height = 46;
      exportRows.forEach((values, rowIndex) => {
        const row = worksheet.getRow(rowIndex + 3);
        values.forEach((value, index) => {
          const cell = row.getCell(index + 1);
          cell.value = value;
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          cell.border = {
            top: { style: "thin" }, bottom: { style: "thin" },
            left: { style: "thin" }, right: { style: "thin" },
          };
          if (rowIndex % 2) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F6FC" } };
          }
        });
      });
      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `पुष्प_प्रविष्टियां_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
    } catch (error) {
      console.error("exportFlowerExcel:", error);
      setMessage({ type: "danger", text: "एक्सेल फाइल बनाने में त्रुटि हुई।" });
    }
  };

  const exportToPDF = () => {
    let wrapper;
    try {
      wrapper = document.createElement("div");
      wrapper.style.padding = "16px";
      wrapper.style.fontFamily = "'Noto Sans Devanagari','Mangal',Arial,sans-serif";
      wrapper.style.color = "#000";
      wrapper.style.background = "#fff";
      const title = document.createElement("h3");
      title.textContent = "सेव की गई पुष्प प्रविष्टियां";
      title.style.textAlign = "center";
      title.style.color = "#2a4682";
      wrapper.appendChild(title);
      const meta = document.createElement("div");
      meta.textContent = `केंद्र: ${filterCenter || "सभी"} | माह: ${filterMonth || "सभी"} | वित्तीय वर्ष: ${filterYear || "सभी"} | पुष्प: ${filterFlower || "सभी"}`;
      meta.style.marginBottom = "12px";
      wrapper.appendChild(meta);
      const table = document.createElement("table");
      table.style.borderCollapse = "collapse";
      table.style.width = "100%";
      table.style.tableLayout = "fixed";
      table.style.fontSize = "8px";
      const thead = document.createElement("thead");
      const headerRow = document.createElement("tr");
      EXPORT_GROUPS.forEach((group) => {
        const th = document.createElement("th");
        th.textContent = group.label;
        if (group.subHeaders) {
          th.colSpan = group.colspan;
        } else {
          th.rowSpan = 2;
        }
        th.style.border = "1px solid #000";
        th.style.padding = "5px";
        th.style.background = "#2a4682";
        th.style.color = "#fff";
        th.style.textAlign = "center";
        headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);
      const subHeaderRow = document.createElement("tr");
      EXPORT_GROUPS.filter((group) => group.subHeaders).forEach((group) => {
        group.subHeaders.forEach((header) => {
          const th = document.createElement("th");
          th.textContent = header;
          th.style.border = "1px solid #000";
          th.style.padding = "4px";
          th.style.background = "#3a5ba0";
          th.style.color = "#fff";
          th.style.textAlign = "center";
          subHeaderRow.appendChild(th);
        });
      });
      thead.appendChild(subHeaderRow);
      table.appendChild(thead);
      const tbody = document.createElement("tbody");
      exportRows.forEach((values, rowIndex) => {
        const row = document.createElement("tr");
        values.forEach((value) => {
          const td = document.createElement("td");
          td.textContent = value;
          td.style.border = "1px solid #000";
          td.style.padding = "4px";
          td.style.textAlign = "center";
          td.style.wordBreak = "break-word";
          if (rowIndex % 2) td.style.background = "#f3f6fc";
          row.appendChild(td);
        });
        tbody.appendChild(row);
      });
      if (!exportRows.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 15;
        cell.textContent = "इस चयन के लिए कोई प्रविष्टि उपलब्ध नहीं है।";
        cell.style.textAlign = "center";
        cell.style.padding = "12px";
        row.appendChild(cell);
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      wrapper.appendChild(table);
      document.body.appendChild(wrapper);
      html2pdf()
        .set({
          margin: 5,
          filename: `पुष्प_प्रविष्टियां_${new Date().toISOString().slice(0, 10)}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#fff" },
          jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
          pagebreak: { mode: ["css", "legacy"] },
        })
        .from(wrapper)
        .save()
        .then(() => {
          if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
        })
        .catch((error) => {
          console.error("exportFlowerPDF:", error);
          if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
          setMessage({ type: "danger", text: "PDF बनाने में त्रुटि हुई।" });
        });
    } catch (error) {
      console.error("exportFlowerPDF:", error);
      if (wrapper && document.body.contains(wrapper)) document.body.removeChild(wrapper);
      setMessage({ type: "danger", text: "PDF बनाने में त्रुटि हुई।" });
    }
  };

  const toggleSelected = (id) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  };

  const entryYearFromMonth = (financialYear, month) => {
    if (!financialYear || !month) return "";
    const [startYear, endYear] = financialYear.split("-").map(Number);
    return MONTHS.indexOf(month) >= 0 && MONTHS.indexOf(month) < 3
      ? endYear
      : startYear;
  };
  const reportMonthLabel = entryMonth || "________";
  const financialYearShort = entryFinancialYear
    ? `${entryFinancialYear.slice(0, 4)}-${entryFinancialYear.slice(-2)}`
    : "________";
  const sumDraftField = (field) =>
    drafts.reduce((sum, draft) => sum + (Number(draft[field]) || 0), 0);

  const handleCenterChange = (center) => {
    setSelectedCenter(center);
    setDrafts(components.map(createDraft));
    setSelectedIds([]);
    setEditingId(null);
  };

  return (
    <Container fluid className="px-3" style={{ paddingTop: "75px" }}>
      <Card className="border-0 shadow-sm mb-3">
        <div className="report-clean-card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
          <h4 style={{ fontSize: "1.15rem", fontWeight: 700, margin: 0 }}>
            प्रशासन: पुष्प मासिक रिपोर्ट - बल्क एंट्री
          </h4>
          <div className="d-flex flex-wrap justify-content-end gap-2">
            <Button
              size="sm"
              variant={viewMode === "entry" ? "light" : "outline-light"}
              onClick={() => setViewMode("entry")}
              className="admin-vegetable-report-mode-button"
            >
              <FaPlus /> नई प्रविष्टि
            </Button>
            <Button
              size="sm"
              variant={viewMode === "view" ? "light" : "outline-light"}
              onClick={() => {
                setSelectedIds([]);
                setEditingId(null);
                setViewMode("view");
              }}
              className="admin-vegetable-report-mode-button"
            >
              <FaEye /> सेव की गई प्रविष्टियां
            </Button>
          </div>
        </div>
      </Card>

      {message.text && (
        <Alert variant={message.type} dismissible onClose={() => setMessage({ type: "", text: "" })}>
          {message.text}
        </Alert>
      )}

      {viewMode === "entry" && (
        <Row className="mb-3">
          <Col md={4}>
            <Form.Group>
              <Form.Label>केंद्र चुनें <span className="text-danger">*</span></Form.Label>
              <Form.Select
                value={selectedCenter}
                onChange={(event) => handleCenterChange(event.target.value)}
                disabled={loading}
              >
                <option value="">-- केंद्र चुनें --</option>
                {centers.map((center) => <option key={center} value={center}>{center}</option>)}
              </Form.Select>
              {loading && <Form.Text className="text-muted">रिपोर्ट डेटा लोड हो रहा है...</Form.Text>}
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>वित्तीय वर्ष</Form.Label>
              <Form.Select value={entryFinancialYear} onChange={(event) => setEntryFinancialYear(event.target.value)}>
                {financialYearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>माह <span className="text-danger">*</span></Form.Label>
              <Form.Select value={entryMonth} onChange={(event) => setEntryMonth(event.target.value)}>
                <option value="">माह चुनें</option>
                {MONTHS.map((month) => <option key={month} value={month}>{month}</option>)}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={2}>
            <Form.Group>
              <Form.Label>प्रभारी का नाम <span className="text-danger">*</span></Form.Label>
              <Form.Control
                value={prabhariName}
                onChange={(event) => setPrabhariName(event.target.value)}
                placeholder="प्रभारी का नाम"
                className="vegetable-report-input"
              />
            </Form.Group>
          </Col>
        </Row>
      )}

      {viewMode === "entry" && (
        <Card className="border-0 shadow-sm mb-3 bg-light" style={{ border: "1px solid #dee2e6" }}>
          <Card.Header className="bg-white border-0 pb-0">
            <h5 style={{ fontSize: "1rem", fontWeight: 600, color: "#2a4682", margin: 0 }}>
              <FaUpload className="me-2" /> एक्सेल से बल्क अपलोड
            </h5>
          </Card.Header>
          <Card.Body>
            <div className="row g-3 align-items-end">
              <Col md={4}>
                <Form.Group>
                  <Form.Label>एक्सेल फाइल चुनें</Form.Label>
                  <Form.Control
                    type="file"
                    ref={fileInputRef}
                    accept=".xlsx"
                    onChange={handleFileSelect}
                    disabled={uploading || !selectedCenter}
                  />
                  <Form.Text className="text-muted">
                    पहले केंद्र चुनें, फिर इसी टेम्पलेट फॉर्मेट में .xlsx फाइल अपलोड करें।
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={2}>
                <Button
                  variant="outline-secondary"
                  onClick={downloadTemplate}
                  disabled={uploading || !isTemplateDownloadEnabled}
                  className="w-100"
                >
                  <FaDownload /> टेम्पलेट डाउनलोड
                </Button>
              </Col>
              <Col md={2}>
                <Button
                  variant="success"
                  onClick={handleBulkUpload}
                  disabled={uploading || !uploadPreview.length || uploadErrors.length > 0}
                  className="w-100"
                >
                  {uploading ? (
                    <><Spinner as="span" size="sm" animation="border" className="me-1" /> अपलोड हो रहा है...</>
                  ) : (
                    <><FaUpload /> अपलोड करें ({uploadPreview.length})</>
                  )}
                </Button>
              </Col>
              <Col md={4}>
                {uploadErrors.length > 0 && (
                  <Alert variant="danger" className="mb-0 py-2" style={{ fontSize: "0.8rem" }}>
                    <strong>त्रुटियां:</strong>
                    <ul className="mb-0 mt-1" style={{ paddingLeft: "1.2rem" }}>
                      {uploadErrors.slice(0, 5).map((error, index) => <li key={`${index}-${error}`}>{error}</li>)}
                      {uploadErrors.length > 5 && <li>... और {uploadErrors.length - 5} त्रुटियां</li>}
                    </ul>
                  </Alert>
                )}
                {!uploadErrors.length && uploadPreview.length > 0 && (
                  <Alert variant="success" className="mb-0 py-2" style={{ fontSize: "0.8rem" }}>
                    <strong>तैयार:</strong> {uploadPreview.length} प्रविष्टियां अपलोड के लिए तैयार हैं।
                  </Alert>
                )}
              </Col>
            </div>
            {uploadProgress.totalRows > 0 && (
              <div className="mt-3" aria-live="polite">
                <div className="d-flex justify-content-between mb-1">
                  <span>अपलोड प्रगति</span>
                  <span>{uploadProgress.completedRows} / {uploadProgress.totalRows} पंक्तियां ({uploadProgressPercent}%)</span>
                </div>
                <ProgressBar
                  now={uploadProgressPercent}
                  label={`${uploadProgressPercent}%`}
                  striped={uploading}
                  animated={uploading}
                  aria-label="एक्सेल अपलोड प्रगति"
                />
              </div>
            )}
            {uploadPreview.length > 0 && (
              <div className="table-responsive mt-3" style={{ maxHeight: "300px", overflowY: "auto" }}>
                <div className="bg-light border rounded p-2 mb-2 small">
                  <strong>सामान्य विवरण:</strong> केंद्र: {uploadPreview[0].centerName} | प्रभारी का नाम: {uploadPreview[0].prabhari} | माह: {uploadPreview[0].month} | वित्तीय वर्ष: {uploadPreview[0].financialYear}
                </div>
                <Table bordered size="sm" className="table-striped" style={{ fontSize: "0.75rem" }}>
                  <thead className="table-light sticky-top">
                    <tr><th>क्र.सं.</th><th>पुष्प</th>{FLOWER_HEADERS.map((header) => <th key={header}>{header}</th>)}<th>टिप्पणी</th></tr>
                  </thead>
                  <tbody>
                    {uploadPreview.map((row, index) => (
                      <tr key={`${row.flower}-${row.rowNumber}`}>
                        <td>{index + 1}</td><td>{row.flower}</td>
                        {INPUT_FIELDS.map(({ key }) => <td key={key}>{row[key]}</td>)}
                        <td>{row.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </Card.Body>
        </Card>
      )}

      {viewMode === "entry" && (
        <Card className="border-0 shadow-sm mb-4">
          <Form onSubmit={handleCreate}>
            {loading ? (
              <div className="text-center py-4"><Spinner animation="border" role="status" /></div>
            ) : !components.length ? (
              <Alert variant="warning" className="mb-0">component-list API में कोई पुष्प उपलब्ध नहीं है।</Alert>
            ) : (
              <>
                <div className="vegetable-report-sheet-wrap">
                  <div className="vegetable-report-sheet">
                    <div className="vegetable-report-title">
                      <h4>पुष्पों के माहवार क्षेत्रफल / उत्पादन के आंकड़े</h4>
                      <div className="d-flex flex-wrap justify-content-around align-items-center gap-2">
                        <div>वर्ष <strong>{financialYearShort}</strong></div>
                        <div>माह — <strong>{reportMonthLabel} {entryYearFromMonth(entryFinancialYear, entryMonth)}</strong></div>
                        <div>केंद्र: <strong>{selectedCenter || "________"}</strong></div>
                      </div>
                    </div>
                    <Table bordered size="sm" className="admin-vegetable-report-table">
                      <thead>
                        <tr>
                          <th rowSpan={2}>क्र.सं.</th>
                          <th rowSpan={2}>पुष्प <span className="text-danger">*</span></th>
                          <th colSpan={4}>क्षेत्रफल <span className="text-danger">*</span></th>
                          <th colSpan={4}>उत्पादन ({financialYearShort}) <span className="text-danger">*</span></th>
                          <th rowSpan={2}>टिप्पणी</th>
                        </tr>
                        <tr>{FLOWER_HEADERS.map((header) => <th key={header}>{header}</th>)}</tr>
                      </thead>
                      <tbody>
                        {drafts.map((draft, index) => (
                          <tr key={draft.key}>
                            <td>{index + 1}</td>
                            <td>{draft.flower}</td>
                            {INPUT_FIELDS.map(({ key, label }) => (
                              <td key={key}>
                                <Form.Control
                                  aria-label={`${draft.flower} - ${label}`}
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={draft[key]}
                                  onChange={(event) => updateDraft(draft.key, key, event.target.value)}
                                  className="vegetable-report-input"
                                />
                              </td>
                            ))}
                            <td>
                              <Form.Control
                                aria-label={`${draft.flower} - टिप्पणी`}
                                value={draft.remarks}
                                onChange={(event) => updateDraft(draft.key, "remarks", event.target.value)}
                                className="vegetable-report-input"
                              />
                            </td>
                          </tr>
                        ))}
                        <tr className="vegetable-report-total">
                          <td colSpan={2}>योग—</td>
                          {INPUT_FIELDS.map(({ key }) => <td key={key}>{sumDraftField(key).toFixed(2)}</td>)}
                          <td>—</td>
                        </tr>
                      </tbody>
                    </Table>
                    <div className="vegetable-report-notes">
                      <div>नोट— क्षेत्रफल और उत्पादन के आंकड़े संबंधित पुष्प एवं चयनित माह के अनुसार दर्ज करें।</div>
                      <div>सभी आवश्यक संख्यात्मक मान शून्य या उससे अधिक होने चाहिए।</div>
                    </div>
                    <div className="vegetable-report-signature">
                      हस्ताक्षर<br />
                      प्रभारी, उद्यान सचल दल केंद्र<br />
                      {selectedCenter}
                    </div>
                  </div>
                </div>
                <div className="d-flex justify-content-end">
                  <Button
                    type="submit"
                    variant="success"
                    size="lg"
                    disabled={submitting || !selectedCenter || loading}
                    className="mt-3"
                  >
                    {submitting ? "सेव हो रहा है..." : "सभी प्रविष्टियां सेव करें"}
                  </Button>
                </div>
              </>
            )}
          </Form>
        </Card>
      )}

      {viewMode === "view" && (
      <Card className="border-0 shadow-sm">
        <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <strong>सेव की गई पुष्प प्रविष्टियां</strong>
          <div className="d-flex flex-wrap gap-2">
            <Button variant="outline-success" size="sm" disabled={!filteredRecords.length} onClick={exportToExcel}>
              <FaFileExcel /> Excel
            </Button>
            <Button variant="outline-danger" size="sm" disabled={!filteredRecords.length} onClick={exportToPDF}>
              <FaFilePdf /> PDF
            </Button>
            <Button variant="outline-danger" size="sm" disabled={!selectedIds.length || submitting} onClick={handleDeleteSelected}>
              <FaTrash /> चयनित हटाएं ({selectedIds.length})
            </Button>
          </div>
        </Card.Header>
        <Card.Body>
          <div className="row g-3 mb-3">
            <Form.Group className="col-12 col-md-3">
              <Form.Label>केंद्र से छांटें</Form.Label>
              <Form.Select value={filterCenter} onChange={(event) => setFilterCenter(event.target.value)}>
                <option value="">सभी केंद्र</option>
                {[...new Set(records.map((record) => record.center_name).filter(Boolean))].sort().map((center) => (
                  <option key={center} value={center}>{center}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="col-12 col-md-3">
              <Form.Label>वित्तीय वर्ष से छांटें</Form.Label>
              <Form.Select value={filterYear} onChange={(event) => setFilterYear(event.target.value)}>
                <option value="">सभी वित्तीय वर्ष</option>
                {[...new Set(records.map((record) => record.financial_year).filter(Boolean))].sort().map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="col-12 col-md-3">
              <Form.Label>माह से छांटें</Form.Label>
              <Form.Select value={filterMonth} onChange={(event) => setFilterMonth(event.target.value)}>
                <option value="">सभी माह</option>
                {MONTHS.filter((month) => records.some((record) => record.month === month)).map((month) => (
                  <option key={month} value={month}>{month}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="col-12 col-md-3">
              <Form.Label>पुष्प से छांटें</Form.Label>
              <Form.Select value={filterFlower} onChange={(event) => setFilterFlower(event.target.value)}>
                <option value="">सभी पुष्प</option>
                {[...new Set(records.map((record) => record.flower).filter(Boolean))].sort().map((flower) => (
                  <option key={flower} value={flower}>{flower}</option>
                ))}
              </Form.Select>
            </Form.Group>
          </div>
          {loading ? (
            <div className="text-center py-4"><Spinner animation="border" /></div>
          ) : (
            <div className="table-responsive">
              <Table bordered hover size="sm" className="align-middle">
                <thead className="table-light">
                  <tr>
                    <th rowSpan={2}><Form.Check aria-label="सभी प्रविष्टियां चुनें" checked={filteredRecords.length > 0 && filteredRecords.every((record) => selectedIds.includes(record.id))} onChange={() => {
                      const allSelected = filteredRecords.every((record) => selectedIds.includes(record.id));
                      setSelectedIds((current) => allSelected
                        ? current.filter((id) => !filteredRecords.some((record) => record.id === id))
                        : [...new Set([...current, ...filteredRecords.map((record) => record.id)])]);
                    }} /></th>
                    <th rowSpan={2}>क्र.सं.</th>
                    <th rowSpan={2}>केंद्र</th>
                    <th rowSpan={2}>पुष्प</th>
                    <th colSpan={4} className="text-center">क्षेत्रफल</th>
                    <th colSpan={4} className="text-center">उत्पादन</th>
                    <th rowSpan={2}>टिप्पणी</th>
                    <th rowSpan={2}>माह</th>
                    <th rowSpan={2}>वित्तीय वर्ष</th>
                    <th rowSpan={2}>प्रभारी का नाम</th>
                    <th rowSpan={2}>कार्यवाही</th>
                  </tr>
                  <tr>{FLOWER_HEADERS.map((header) => <th key={header}>{header}</th>)}</tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record, index) => (
                    <tr key={record.id ?? index}>
                      <td><Form.Check aria-label={`${record.flower} चुनें`} checked={selectedIds.includes(record.id)} onChange={() => toggleSelected(record.id)} /></td>
                      <td>{index + 1}</td>
                      <td>{record.center_name || "—"}</td>
                      <td>{record.flower || ""}</td>
                      {INPUT_FIELDS.map(({ key }) => (
                        <td key={key}>
                          {editingId === record.id
                            ? <Form.Control type="number" min="0" step="0.01" value={editingRecord?.[key] ?? ""} onChange={(event) => setEditingRecord((current) => ({ ...current, [key]: event.target.value }))} />
                            : formatNumber(record[key])}
                        </td>
                      ))}
                      <td>
                        {editingId === record.id
                          ? <Form.Control value={editingRecord?.remarks ?? ""} onChange={(event) => setEditingRecord((current) => ({ ...current, remarks: event.target.value }))} />
                          : record.remarks || "—"}
                      </td>
                      <td>{record.month || "—"}</td>
                      <td>{record.financial_year || "—"}</td>
                      <td>{record.prabhari_ka_naam || "—"}</td>
                      <td className="text-nowrap">
                        {editingId === record.id ? (
                          <>
                            <Button size="sm" variant="success" className="me-1" disabled={submitting} onClick={() => handleUpdate(record)}><FaSave /></Button>
                            <Button size="sm" variant="secondary" disabled={submitting} onClick={() => { setEditingId(null); setEditingRecord(null); }}><FaTimes /></Button>
                          </>
                        ) : (
                          <Button size="sm" variant="outline-primary" onClick={() => startEditing(record)}><FaEdit /></Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!filteredRecords.length && (
                    <tr><td colSpan={17} className="text-center text-muted py-4">इस चयन के लिए कोई प्रविष्टि उपलब्ध नहीं है।</td></tr>
                  )}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>
      )}
    </Container>
  );
};

export default AdminFlowerReport;
