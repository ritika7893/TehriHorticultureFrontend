import React, { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  Alert,
  Button,
  Card,
  Container,
  Form,
  Spinner,
  Table,
  Row,
  Col,
  ProgressBar,
} from "react-bootstrap";
import Select, { components as selectComponents } from "react-select";
import { FaFileExcel, FaFilePdf, FaPlus, FaEye, FaEdit, FaTrash, FaUpload, FaDownload } from "react-icons/fa";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import html2pdf from "html2pdf.js";
import "./AdminVegetableReport.css";

const API_BASE =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api";
const CENTERS_URL = `${API_BASE}/get-centers/`;
const COMPONENTS_URL = `${API_BASE}/component-list/`;
const REPORT_URL = `${API_BASE}/fruit-monthly-report/`;

const MONTHS = [
  "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून",
  "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर",
];

const INPUT_FIELDS = [
  "previous_month_total_area",
  "current_month_planted_area",
  "damaged_area",
  "current_month_production",
  "previous_month_production",
];

const INPUT_LABELS = {
  previous_month_total_area: "गत माह तक का कुल क्षेत्रफल",
  current_month_planted_area: "वर्तमान माह में नवरोपित क्षेत्रफल",
  damaged_area: "वर्तमान माह में क्षतिग्रस्त क्षेत्रफल",
  current_month_production: "वर्तमान माह उत्पादन",
  previous_month_production: "गत माह तक उत्पादन",
  remarks: "अभ्युक्ति",
};

const HEADER_GROUPS = [
  { label: "क्र.सं.", colspan: 1, hasSub: false, subHeaders: [] },
  { label: "फल *", colspan: 1, hasSub: false, subHeaders: [] },
  {
    label: "क्षेत्रफल (हेक्टेयर) *",
    colspan: 3,
    hasSub: true,
    subHeaders: [
      "गत माह तक का कुल क्षेत्रफल",
      "वर्तमान माह में नवरोपित क्षेत्रफल",
      "माह में कीट-व्याधि, सूखा, अतिवृष्टि आदि से क्षति (5 के सापेक्ष)",
    ],
  },
  {
    label: "उत्पादन (कुंटल)",
    colspan: 2,
    hasSub: true,
    subHeaders: ["वर्तमान माह उत्पादन", "गत माह तक उत्पादन"],
  },
  { label: "अभ्युक्ति", colspan: 1, hasSub: false, subHeaders: [] },
];

const TOTAL_COLUMNS = 8;
const getExportHeaderGroups = (financialYearLabel) =>
  HEADER_GROUPS.map((group) =>
    group.label === "उत्पादन (कुंटल)"
      ? {
          ...group,
          label: `उत्पादन (कुंटल) (${financialYearLabel}) *`,
        }
      : group,
  );

const getCurrentFinancialYear = () => {
  const date = new Date();
  const startYear =
    date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}-${startYear + 1}`;
};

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

const getItems = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];

const formatNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "0.00";
};

const normalizeCenterName = (value) =>
  String(value ?? "").trim().toLocaleLowerCase();

const CheckboxSelectOption = (props) => (
  <selectComponents.Option {...props}>
    <div className="d-flex align-items-center gap-2">
      <input
        type="checkbox"
        checked={props.isSelected}
        readOnly
        tabIndex={-1}
        aria-hidden="true"
      />
      <span>{props.label}</span>
    </div>
  </selectComponents.Option>
);

const MultiSelectActions = ({ disabled, onSelectAll, onDeselectAll }) => (
  <div className="d-flex flex-nowrap gap-2">
    <Button
      type="button"
      variant="link"
      size="sm"
      className="p-0 text-decoration-none text-nowrap"
      disabled={disabled}
      onClick={onSelectAll}
    >
      सभी चुनें
    </Button>
    <Button
      type="button"
      variant="link"
      size="sm"
      className="p-0 text-decoration-none text-nowrap"
      disabled={disabled}
      onClick={onDeselectAll}
    >
      सभी हटाएं
    </Button>
  </div>
);

const createDraft = (key, fruit = "", investmentName = "") => ({
  key,
  fruit,
  investmentName,
  previous_month_total_area: "",
  current_month_planted_area: "",
  damaged_area: "",
  current_month_production: "",
  previous_month_production: "",
  remarks: "",
});

const AdminFruitReport = () => {
  const [centers, setCenters] = useState([]);
  const [components, setComponents] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [records, setRecords] = useState([]);
  const [selectedCenter, setSelectedCenter] = useState("");
  const [selectedReportCenters, setSelectedReportCenters] = useState([]);
  const [entryMonth, setEntryMonth] = useState("");
  const [entryFinancialYear, setEntryFinancialYear] = useState(getCurrentFinancialYear);
  const [prabhariName, setPrabhariName] = useState("");
  const [loadingCenters, setLoadingCenters] = useState(true);
  const [loadingComponents, setLoadingComponents] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [filterMonths, setFilterMonths] = useState([]);
  const [filterFinancialYears, setFilterFinancialYears] = useState([]);
  const [filterVegetables, setFilterVegetables] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [viewMode, setViewMode] = useState("entry");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreview, setUploadPreview] = useState([]);
  const [uploadErrors, setUploadErrors] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({
    completedRows: 0,
    totalRows: 0,
  });
  const fileInputRef = useRef(null);
  const formRef = useRef(null);
  const uploadProgressPercent = uploadProgress.totalRows
    ? Math.round(
        (uploadProgress.completedRows / uploadProgress.totalRows) * 100,
      )
    : 0;
  const isTemplateDownloadEnabled = Boolean(
    selectedCenter &&
    entryFinancialYear &&
    entryMonth &&
    String(prabhariName || "").trim(),
  );

  const loadCenters = useCallback(async () => {
    setLoadingCenters(true);
    try {
      const response = await fetch(CENTERS_URL);
      const data = await readResponse(response);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "केंद्रों की सूची प्राप्त नहीं हो सकी।"),
        );
      }
      if (data?.data && Array.isArray(data.data)) {
        setCenters(data.data.sort());
      } else if (Array.isArray(data)) {
        setCenters(data.sort());
      }
    } catch (error) {
      console.error("loadCenters:", error);
      setMessage({
        type: "danger",
        text: error.message || "केंद्रों की सूची प्राप्त नहीं हो सकी।",
      });
    } finally {
      setLoadingCenters(false);
    }
  }, []);

  const loadComponents = useCallback(async () => {
    setLoadingComponents(true);
    try {
      const response = await fetch(COMPONENTS_URL);
      const data = await readResponse(response);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "फलों की सूची प्राप्त नहीं हो सकी।"),
        );
      }
      const fruitComponents = getItems(data)
        .filter(
          (item) =>
            item.investment_name === "फल" ||
            item.investment_name === "फल-नींबू प्रजाति",
        )
        .sort((a, b) => Number(a.id) - Number(b.id));
      setComponents(fruitComponents);
    } catch (error) {
      console.error("loadFruitComponents:", error);
      setMessage({
        type: "danger",
        text: error.message || "फलों की सूची प्राप्त नहीं हो सकी।",
      });
    } finally {
      setLoadingComponents(false);
    }
  }, []);

  const loadRecords = useCallback(async () => {
    setLoadingRecords(true);
    try {
      const response = await fetch(REPORT_URL);
      const data = await readResponse(response);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "फल रिपोर्ट प्राप्त नहीं हो सकी।"),
        );
      }
      setRecords(getItems(data));
    } catch (error) {
      console.error("loadFruitReports:", error);
      setMessage({
        type: "danger",
        text: error.message || "फल रिपोर्ट प्राप्त नहीं हो सकी।",
      });
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  useEffect(() => {
    loadCenters();
  }, [loadCenters]);

  useEffect(() => {
    loadComponents();
  }, [loadComponents]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (components.length > 0) {
      setDrafts(
        components.map((component) =>
          createDraft(
            component.id,
            component.sub_investment_name,
            component.investment_name,
          ),
        ),
      );
    }
  }, [components]);

  // Parse Excel file and validate data
  const parseExcelFile = useCallback(async (file) => {
    setUploadPreview([]);
    setUploadErrors([]);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);
      const worksheet = workbook.worksheets[0];
      
      if (!worksheet) {
        setUploadErrors(["एक्सेल फाइल में कोई शीट नहीं मिली।"]);
        return;
      }

      const fruitMap = {};
      components.forEach((comp) => {
        fruitMap[comp.sub_investment_name.trim()] = comp.id;
      });

      const readCellText = (value) => {
        if (value === null || value === undefined) return "";
        if (typeof value === "object" && Array.isArray(value.richText)) {
          return value.richText.map((part) => part.text).join("").trim();
        }
        return String(value).trim();
      };
      const metadataRow = worksheet.getRow(2);
      const centerName = readCellText(metadataRow.getCell(2).value);
      const prabhari = readCellText(metadataRow.getCell(4).value);
      const month = readCellText(metadataRow.getCell(6).value);
      const finYear = readCellText(metadataRow.getCell(8).value);

      if (!selectedCenter) {
        setUploadErrors(["अपलोड से पहले केंद्र चुनें।"]);
        return;
      }

      const requiredMetadata = [
        { value: centerName, label: "केंद्र" },
        { value: prabhari, label: "प्रभारी का नाम" },
        { value: month, label: "माह" },
        { value: finYear, label: "वित्तीय वर्ष" },
      ];
      const missingMetadata = requiredMetadata
        .filter((field) => !field.value)
        .map((field) => `सामान्य विवरण में ${field.label} आवश्यक है।`);
      if (missingMetadata.length > 0) {
        setUploadErrors(missingMetadata);
        return;
      }

      if (normalizeCenterName(centerName) !== normalizeCenterName(selectedCenter)) {
        setUploadErrors([
          `सामान्य विवरण में केंद्र "${centerName}" चुने गए केंद्र "${selectedCenter}" से मेल नहीं खाता।`,
        ]);
        return;
      }

      const previewData = [];
      const errors = [];

      worksheet.eachRow({ includeEmpty: false }, (row, rowNum) => {
        if (rowNum <= 4) return;

        const fruit = readCellText(row.getCell(2).value);
        if (!fruit) {
          errors.push(`पंक्ति ${rowNum}: फल का नाम नहीं है।`);
          return;
        }

        const compId = fruitMap[fruit];
        if (!compId) {
          errors.push(`पंक्ति ${rowNum}: "${fruit}" फल component-list में नहीं मिला।`);
          return;
        }

        const currentSown = row.getCell(3).value;
        const prevSown = row.getCell(4).value;
        const damaged = row.getCell(5).value;
        const currentProd = row.getCell(6).value;
        const prevProd = row.getCell(7).value;
        const remarks = readCellText(row.getCell(8).value);

        const requiredFields = [
          { value: currentSown, label: "वर्तमान माह में नवरोपित क्षेत्रफल" },
          { value: prevSown, label: "गत माह तक का कुल क्षेत्रफल" },
          { value: damaged, label: "क्षतिग्रस्त क्षेत्रफल" },
          { value: currentProd, label: "वर्तमान माह उत्पादन" },
          { value: prevProd, label: "गत माह तक उत्पादन" },
        ];

        for (const field of requiredFields) {
          if (field.value === null || field.value === undefined || field.value === "") {
            errors.push(`पंक्ति ${rowNum}: ${field.label} आवश्यक है।`);
            return;
          }
        }

        const validateNum = (val, label) => {
          const num = Number(val);
          if (!Number.isFinite(num) || num < 0) {
            throw new Error(`${label} में शून्य या उससे अधिक संख्या दर्ज करें।`);
          }
          return num.toFixed(2);
        };

        try {
          previewData.push({
            compId,
            centerName,
            current_month_planted_area: validateNum(currentSown, "वर्तमान माह में नवरोपित क्षेत्रफल"),
            previous_month_total_area: validateNum(prevSown, "गत माह तक का कुल क्षेत्रफल"),
            damaged_area: validateNum(damaged, "क्षतिग्रस्त क्षेत्रफल"),
            current_month_production: validateNum(currentProd, "वर्तमान माह उत्पादन"),
            previous_month_production: validateNum(prevProd, "गत माह तक उत्पादन"),
            remarks,
            fruit,
            month,
            financial_year: finYear,
            prabhari_ka_naam: prabhari,
            rowNum,
          });
        } catch (err) {
          errors.push(`पंक्ति ${rowNum}: ${err.message}`);
        }
      });

      if (previewData.length === 0 && errors.length === 0) {
        errors.push("एक्सेल फाइल में कोई मान्य डेटा नहीं मिला।");
      }

      setUploadPreview(previewData);
      setUploadErrors(errors);
    } catch (error) {
      console.error("parseExcelFile:", error);
      setUploadErrors([`फाइल पढ़ने में त्रुटि: ${error.message}`]);
    }
  }, [components, selectedCenter]);

  useEffect(() => {
    if (uploadFile) {
      parseExcelFile(uploadFile);
    }
  }, [uploadFile, parseExcelFile]);

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      setUploadFile(file);
      setUploadProgress({ completedRows: 0, totalRows: 0 });
    }
  };

  const handleBulkUpload = async () => {
    if (!selectedCenter) {
      setMessage({ type: "danger", text: "कृपया केंद्र चुनें।" });
      return;
    }
    if (uploadPreview.length === 0) {
      setMessage({ type: "danger", text: "कोई मान्य डेटा अपलोड के लिए नहीं है।" });
      return;
    }

    const centerMismatches = uploadPreview.filter(
      (data) =>
        normalizeCenterName(data.centerName) !==
        normalizeCenterName(selectedCenter),
    );
    if (centerMismatches.length > 0) {
      setUploadErrors(
        centerMismatches.map(
          (data) =>
            `पंक्ति ${data.rowNum}: केंद्र नाम "${data.centerName}" चुने गए केंद्र "${selectedCenter}" से मेल नहीं खाता।`,
        ),
      );
      setUploadPreview([]);
      return;
    }

    const allFruits = components.map((component) => component.sub_investment_name);
    const uploadedFruits = [...new Set(uploadPreview.map((data) => data.fruit))];
    const missingFruits = allFruits.filter((fruit) => !uploadedFruits.includes(fruit));

    if (missingFruits.length > 0) {
      setMessage({
        type: "danger",
        text: `निम्नलिखित फलों की जानकारी दर्ज नहीं है: ${missingFruits.join(", ")}`,
      });
      return;
    }

    setUploading(true);
    setMessage({ type: "", text: "" });
    setUploadProgress({
      completedRows: 0,
      totalRows: uploadPreview.length,
    });
    const succeeded = [];
    const failures = [];

    for (let index = 0; index < uploadPreview.length; index += 1) {
      const data = uploadPreview[index];
      try {
        const payload = {
          center_name: data.centerName,
          fruit: data.fruit,
          current_month_planted_area: data.current_month_planted_area,
          previous_month_total_area: data.previous_month_total_area,
          damaged_area: data.damaged_area,
          current_month_production: data.current_month_production,
          previous_month_production: data.previous_month_production,
          remarks: data.remarks,
          financial_year: data.financial_year,
          month: data.month,
          prabhari_ka_naam: data.prabhari_ka_naam,
        };
        const response = await fetch(REPORT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const responseData = await readResponse(response);
        if (!response.ok) {
          throw new Error(getErrorMessage(responseData, "प्रविष्टि सेव नहीं हो सकी।"));
        }
        succeeded.push(data.fruit);
      } catch (error) {
        console.error("bulkUpload:", error);
        failures.push(`${data.fruit}: ${error.message || "सेव नहीं हुआ"}`);
      }
      setUploadProgress({
        completedRows: index + 1,
        totalRows: uploadPreview.length,
      });
    }

    setUploadFile(null);
    setUploadPreview([]);
    setUploadErrors([]);
    if (fileInputRef.current) fileInputRef.current.value = "";

    if (succeeded.length) {
      const successText = failures.length
        ? `${succeeded.length} प्रविष्टि सेव हुई। ${failures.join(" ")}`
        : `${succeeded.length} प्रविष्टि सफलतापूर्वक सेव हुई।`;
      setMessage({
        type: failures.length ? "warning" : "success",
        text: successText,
      });
      if (!failures.length) {
        alert(`${succeeded.length} प्रविष्टि सफलतापूर्वक सेव हुई।`);
      }
      await loadRecords();
    } else {
      setMessage({
        type: "danger",
        text: failures.join(" ") || "कोई प्रविष्टि सेव नहीं हो सकी।",
      });
    }
    setUploading(false);
  };

  const downloadTemplate = () => {
    if (!isTemplateDownloadEnabled) return;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Template", {
      views: [{ state: "frozen", ySplit: 4 }],
    });

    ws.mergeCells("A1:H1");
    const titleCell = ws.getCell("A1");
    titleCell.value = "फल रिपोर्ट अपलोड टेम्पलेट";
    titleCell.font = { bold: true, color: { argb: "FF000000" }, size: 14 };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(1).height = 28;

    const metadataRow = ws.getRow(2);
    const metadata = [
      ["केंद्र", selectedCenter || ""],
      ["प्रभारी का नाम", prabhariName || ""],
      ["माह", entryMonth || ""],
      ["वित्तीय वर्ष", entryFinancialYear || ""],
    ];
    metadata.forEach(([label, value], index) => {
      const labelCell = metadataRow.getCell(index * 2 + 1);
      const valueCell = metadataRow.getCell(index * 2 + 2);
      labelCell.value = label;
      valueCell.value = value;
      [labelCell, valueCell].forEach((cell) => {
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.border = {
          top: { style: "thin" }, bottom: { style: "thin" },
          left: { style: "thin" }, right: { style: "thin" },
        };
      });
      labelCell.font = { bold: true, color: { argb: "FF000000" }, size: 10 };
      labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E6E6" } };
      valueCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } };
    });
    metadataRow.height = 30;

    ws.mergeCells("A3:A4");
    ws.mergeCells("B3:B4");
    ws.mergeCells("C3:E3");
    ws.mergeCells("F3:G3");
    ws.mergeCells("H3:H4");
    ws.getCell("A3").value = "क्र.सं.";
    ws.getCell("B3").value = "फल";
    ws.getCell("C3").value = "क्षेत्रफल (हेक्टेयर)";
    ws.getCell("F3").value = "उत्पादन (क्विंटल)";
    ws.getCell("H3").value = "अभ्युक्ति";
    [
      "वर्तमान माह में नवरोपित क्षेत्रफल",
      "गत माह तक का कुल क्षेत्रफल",
      "क्षतिग्रस्त क्षेत्रफल",
      "वर्तमान माह उत्पादन",
      "गत माह तक उत्पादन",
    ].forEach((label, index) => {
      ws.getRow(4).getCell(index + 3).value = label;
    });

    [3, 4].forEach((rowNum) => {
      const row = ws.getRow(rowNum);
      for (let column = 1; column <= 8; column += 1) {
        const cell = row.getCell(column);
        cell.font = { bold: true, color: { argb: "FF000000" }, size: 10 };
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.border = {
          top: { style: "thin" }, bottom: { style: "thin" },
          left: { style: "thin" }, right: { style: "thin" },
        };
      }
    });
    ws.getRow(3).height = 25;
    ws.getRow(4).height = 42;

    const fruitComponents = components
      .filter(
        (component) =>
          component.investment_name === "फल" ||
          component.investment_name === "फल-नींबू प्रजाति",
      )
      .sort((a, b) => Number(a.id) - Number(b.id));

    fruitComponents.forEach((component, index) => {
      const rowNum = index + 5;
      const sampleRow = ws.getRow(rowNum);
      const sampleData = [
        index + 1,
        component.sub_investment_name,
        "", "", "", "", "", "",
      ];
      sampleData.forEach((val, i) => {
        const cell = sampleRow.getCell(i + 1);
        cell.value = val;
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.border = {
          top: { style: "thin" }, bottom: { style: "thin" },
          left: { style: "thin" }, right: { style: "thin" }
        };
      });
    });

    ws.columns = [
      { width: 10 }, { width: 22 }, { width: 23 }, { width: 23 },
      { width: 20 }, { width: 22 }, { width: 22 }, { width: 25 },
    ];

    wb.xlsx.writeBuffer().then((buffer) => {
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        "फल_रिपोर्ट_टेम्पलेट.xlsx"
      );
    });
  };

  const updateDraft = (key, field, value) => {
    setDrafts((current) =>
      current.map((draft) =>
        draft.key === key ? { ...draft, [field]: value } : draft,
      ),
    );
  };

  const validateDraftFields = (draft) => {
    const errors = {};
    const validatedFields = {};
    INPUT_FIELDS.forEach((field) => {
      const value = String(draft[field] ?? "").trim();
      if (!value) {
        errors[field] = "यह फील्ड आवश्यक है";
      } else if (!Number.isFinite(Number(value)) || Number(value) < 0) {
        errors[field] = `${INPUT_LABELS[field]} में शून्य या उससे अधिक संख्या दर्ज करें।`;
      } else {
        validatedFields[field] = Number(value).toFixed(2);
      }
    });
    return { errors, validatedFields };
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setMessage({ type: "", text: "" });
    setFieldErrors({});
    let hasErrors = false;

    if (!selectedCenter) {
      setMessage({
        type: "danger",
        text: "कृपया केंद्र चुनें।",
      });
      return;
    }
    if (!entryMonth) {
      setFieldErrors((prev) => ({ ...prev, entryMonth: "यह फील्ड आवश्यक है" }));
      hasErrors = true;
    }
    if (!String(prabhariName || "").trim()) {
      setFieldErrors((prev) => ({ ...prev, prabhariName: "यह फील्ड आवश्यक है" }));
      hasErrors = true;
    }
    const allErrors = {};
    const validatedDraftFields = {};
    drafts.forEach((draft) => {
      const { errors, validatedFields } = validateDraftFields(draft);
      validatedDraftFields[draft.key] = validatedFields;
      if (Object.keys(errors).length > 0) {
        allErrors[draft.key] = errors;
        hasErrors = true;
      }
    });
    if (hasErrors) {
      setFieldErrors((prev) => ({ ...prev, ...allErrors }));
      setMessage({
        type: "danger",
        text: "कृपया सभी आवश्यक फील्ड भरें।",
      });
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    let payloads;
    try {
      payloads = drafts.map((draft) => ({
        center_name: selectedCenter,
        fruit: draft.fruit,
        ...validatedDraftFields[draft.key],
        prabhari_ka_naam: String(prabhariName || "").trim(),
        remarks: String(draft.remarks || "").trim(),
        financial_year: entryFinancialYear,
        month: entryMonth,
      }));
    } catch (error) {
      setMessage({ type: "danger", text: error.message });
      return;
    }

    setSubmitting(true);
    const succeededKeys = [];
    const failures = [];
    for (let index = 0; index < drafts.length; index += 1) {
      try {
        const response = await fetch(REPORT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payloads[index]),
        });
        const data = await readResponse(response);
        if (!response.ok) {
          throw new Error(getErrorMessage(data, "प्रविष्टि सेव नहीं हो सकी।"));
        }
        succeededKeys.push(drafts[index].key);
      } catch (error) {
        console.error("createFruitReport:", error);
        failures.push(
          `${drafts[index].fruit}: ${error.message || "सेव नहीं हुआ"}`,
        );
      }
    }

    setDrafts((current) => {
      return current.map((draft) =>
        succeededKeys.includes(draft.key)
          ? createDraft(draft.key, draft.fruit, draft.investmentName)
          : draft,
      );
    });
    if (succeededKeys.length) {
      const successText = failures.length
        ? `${succeededKeys.length} प्रविष्टि सेव हुई। ${failures.join(" ")}`
        : `${succeededKeys.length} प्रविष्टि सफलतापूर्वक सेव हुई।`;
      setMessage({
        type: failures.length ? "warning" : "success",
        text: successText,
      });
      if (!failures.length) {
        alert(`${succeededKeys.length} प्रविष्टि सफलतापूर्वक सेव हुई।`);
      }
      await loadRecords();
    } else {
      setMessage({
        type: "danger",
        text: failures.join(" ") || "प्रविष्टि सेव नहीं हो सकी।",
      });
    }
    setSubmitting(false);
  };

  const renderDraftInput = (draft, field) => {
    const error = fieldErrors[draft.key]?.[field];
    return (
      <div>
        <Form.Control
          aria-label={`${draft.fruit || "फल"} - ${INPUT_LABELS[field]}`}
          type="number"
          min="0"
          step="0.01"
          value={draft[field]}
          onChange={(event) => {
            updateDraft(draft.key, field, event.target.value);
            if (fieldErrors[draft.key]?.[field]) {
              setFieldErrors((prev) => {
                const next = { ...prev };
                if (next[draft.key]) {
                  const fieldErrorsCopy = { ...next[draft.key] };
                  delete fieldErrorsCopy[field];
                  if (Object.keys(fieldErrorsCopy).length === 0) {
                    delete next[draft.key];
                  } else {
                    next[draft.key] = fieldErrorsCopy;
                  }
                }
                return next;
              });
            }
          }}
          className="vegetable-report-input"
          isInvalid={!!error}
        />
        {error && (
          <div className="invalid-feedback d-block" style={{ fontSize: "0.75rem", marginTop: "2px" }}>
            {error}
          </div>
        )}
      </div>
    );
  };

  const sumDraftField = (field) =>
    drafts.reduce((sum, draft) => sum + (Number(draft[field]) || 0), 0);

  const sumDraftListField = (draftList, field) =>
    draftList.reduce((sum, draft) => sum + (Number(draft[field]) || 0), 0);

  const reportMonthLabel =
    MONTHS.find((month) => month === entryMonth) || "________";
  const financialYearShort = entryFinancialYear
    ? `${entryFinancialYear.slice(0, 4)}-${entryFinancialYear.slice(-2)}`
    : "________";

  const centerRecords = useMemo(() => {
    if (!selectedReportCenters.length) return records;
    const centerKeys = new Set(selectedReportCenters.map(normalizeCenterName));
    return records.filter((record) =>
      centerKeys.has(normalizeCenterName(record.center_name)),
    );
  }, [records, selectedReportCenters]);

  const filteredRecords = useMemo(
    () =>
      centerRecords.filter(
        (record) =>
          (!filterFinancialYears.length ||
            filterFinancialYears.includes(record.financial_year)) &&
          (!filterMonths.length || filterMonths.includes(record.month)) &&
          (!filterVegetables.length ||
            filterVegetables.includes(record.fruit)),
      ),
    [centerRecords, filterFinancialYears, filterMonths, filterVegetables],
  );

  const uniqueFinancialYears = useMemo(
    () =>
      [...new Set(centerRecords.map((r) => r.financial_year).filter(Boolean))].sort(),
    [centerRecords],
  );
  const uniqueMonths = useMemo(
    () =>
      [...new Set(centerRecords.map((r) => r.month).filter(Boolean))].sort(
        (a, b) => MONTHS.indexOf(a) - MONTHS.indexOf(b),
      ),
    [centerRecords],
  );
  const uniqueVegetables = useMemo(
    () =>
      [...new Set(centerRecords.map((record) => record.fruit).filter(Boolean))].sort(),
    [centerRecords],
  );
  const uploadedCenters = useMemo(
    () =>
      [...new Set(records.map((record) => String(record.center_name || "").trim()).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b),
      ),
    [records],
  );
  const centerFilterOptions = useMemo(
    () => uploadedCenters.map((center) => ({ value: center, label: center })),
    [uploadedCenters],
  );
  const selectedCenterOptions = useMemo(
    () =>
      centerFilterOptions.filter((option) =>
        selectedReportCenters.includes(option.value),
      ),
    [centerFilterOptions, selectedReportCenters],
  );
  const financialYearOptions = useMemo(
    () => uniqueFinancialYears.map((year) => ({ value: year, label: year })),
    [uniqueFinancialYears],
  );
  const monthOptions = useMemo(
    () => uniqueMonths.map((month) => ({ value: month, label: month })),
    [uniqueMonths],
  );
  const vegetableOptions = useMemo(
    () =>
      uniqueVegetables.map((fruit) => ({
        value: fruit,
        label: fruit,
      })),
    [uniqueVegetables],
  );
  const selectedFinancialYearOptions = useMemo(
    () =>
      financialYearOptions.filter((option) =>
        filterFinancialYears.includes(option.value),
      ),
    [filterFinancialYears, financialYearOptions],
  );
  const selectedMonthOptions = useMemo(
    () =>
      monthOptions.filter((option) => filterMonths.includes(option.value)),
    [filterMonths, monthOptions],
  );
  const selectedVegetableOptions = useMemo(
    () =>
      vegetableOptions.filter((option) =>
        filterVegetables.includes(option.value),
      ),
    [filterVegetables, vegetableOptions],
  );

  const handleReportCenterFilterChange = (centers) => {
    setSelectedReportCenters(centers);
    setFilterFinancialYears([]);
    setFilterMonths([]);
    setFilterVegetables([]);
    setSelectedIds([]);
    setEditingId(null);
  };

  const toggleSelected = (id) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((sid) => sid !== id)
        : [...current, id],
    );
  };

  const toggleAllVisible = () => {
    const visibleIds = filteredRecords.map((r) => r.id);
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds((current) =>
      allSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])],
    );
  };

  const startEditing = (record) => {
    setEditingId(record.id);
    setEditingRecord({ ...record });
  };

  const updateEditingRecord = (field, value) => {
    setEditingRecord((current) => ({ ...current, [field]: value }));
  };

  const handleUpdate = async (record) => {
    if (!record?.id || !editingRecord) return;
    const { errors, validatedFields } = validateDraftFields(editingRecord);
    if (Object.keys(errors).length > 0) {
      setMessage({
        type: "danger",
        text: Object.values(errors).join(" "),
      });
      return;
    }
    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      const payload = {
        id: record.id,
        center_name: selectedCenter,
        fruit: record.fruit,
        ...validatedFields,
        prabhari_ka_naam: String(editingRecord.prabhari_ka_naam || "").trim(),
        remarks: String(editingRecord.remarks || "").trim(),
        financial_year: record.financial_year,
        month: record.month,
      };
      const response = await fetch(REPORT_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await readResponse(response);
      if (!response.ok) {
        throw new Error(getErrorMessage(data, "प्रविष्टि अपडेट नहीं हो सकी।"));
      }
      setEditingId(null);
      setEditingRecord(null);
      setMessage({ type: "success", text: "प्रविष्टि सफलतापूर्वक अपडेट हुई।" });
      await loadRecords();
    } catch (error) {
      console.error("updateFruitReport:", error);
      setMessage({
        type: "danger",
        text: error.message || "प्रविष्टि अपडेट नहीं हो सकी।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`चुनी गई ${selectedIds.length} प्रविष्टि हटाएं?`)) return;
    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await fetch(REPORT_URL, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await readResponse(response);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "प्रविष्टियां हटाई नहीं जा सकीं।"),
        );
      }
      setSelectedIds([]);
      setMessage({ type: "success", text: "चुनी गई प्रविष्टियां हटा दी गईं।" });
      await loadRecords();
    } catch (error) {
      console.error("deleteFruitReports:", error);
      setMessage({
        type: "danger",
        text: error.message || "प्रविष्टियां हटाई नहीं जा सकीं।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getExportContext = () => {
    const years = [...new Set(
      filteredRecords.map((record) => record.financial_year).filter(Boolean),
    )].sort();
    const periods = [...new Set(
      filteredRecords
        .map((record) => {
          const month = String(record.month || "").trim();
          if (!month) return "";
          const [startYear, endYear] = String(record.financial_year || "")
            .split("-")
            .map(Number);
          const calendarYear =
            MONTHS.indexOf(month) >= 0 && MONTHS.indexOf(month) < 3
              ? endYear
              : startYear;
          return `${month}${Number.isFinite(calendarYear) ? ` ${calendarYear}` : ""}`;
        })
        .filter(Boolean),
    )].sort();
    const centersInReport = [...new Set(
      filteredRecords
        .map((record) => String(record.center_name || "").trim())
        .filter(Boolean),
    )].sort((a, b) => a.localeCompare(b));
    const prabhariNames = [...new Set(
      filteredRecords
        .map((record) => String(record.prabhari_ka_naam || "").trim())
        .filter(Boolean),
    )].sort((a, b) => a.localeCompare(b));

    return {
      centerLabel: centersInReport.length
        ? centersInReport.join(", ")
        : "सभी केंद्र",
      financialYearLabel:
        years.length === 1
          ? `${String(years[0]).slice(0, 4)}-${String(years[0]).slice(-2)}`
          : years.length
            ? "विभिन्न वर्ष"
            : "________",
      periodLabel:
        periods.length === 1
          ? periods[0]
          : periods.length
            ? "विभिन्न माह"
            : "________",
      notesPeriod:
        periods.length === 1 ? periods[0] : "प्रत्येक चयनित माह",
      prabhariLabel: prabhariNames.length
        ? prabhariNames.join(", ")
        : "—",
      fileLabel:
        centersInReport.length === 1 ? centersInReport[0] : "सभी केंद्र",
    };
  };

  const buildRow = (record, index) => [
    index + 1,
    record.fruit || "",
    formatNumber(record.previous_month_total_area),
    formatNumber(record.current_month_planted_area),
    formatNumber(record.damaged_area),
    formatNumber(record.current_month_production),
    formatNumber(record.previous_month_production),
    record.remarks || "",
  ];

  const getExportRecordGroups = () => {
    const citrusFruitNames = new Set(
      components
        .filter((component) => component.investment_name === "फल-नींबू प्रजाति")
        .map((component) =>
          String(component.sub_investment_name || "").trim().toLocaleLowerCase(),
        ),
    );
    return {
      fruitRecords: filteredRecords.filter(
        (record) =>
          !citrusFruitNames.has(
            String(record.fruit || "").trim().toLocaleLowerCase(),
          ),
      ),
      citrusRecords: filteredRecords.filter((record) =>
        citrusFruitNames.has(
          String(record.fruit || "").trim().toLocaleLowerCase(),
        ),
      ),
    };
  };

  const exportToExcel = async () => {
    try {
      const context = getExportContext();
      const headerGroups = getExportHeaderGroups(context.financialYearLabel);
      const { fruitRecords, citrusRecords } = getExportRecordGroups();
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("फल प्रविष्टियां", {
        views: [{ state: "frozen", ySplit: 6 }],
      });

      const colWidths = [8, 22, 22, 22, 24, 22, 22, 24];
      ws.columns = colWidths.map((w) => ({ width: w }));
      ws.pageSetup = {
        paperSize: 9,
        orientation: "landscape",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      };

      const applyCellBorder = (cell, color = "FFE0E4EA") => {
        cell.border = {
          top: { style: "thin", color: { argb: color } },
          bottom: { style: "thin", color: { argb: color } },
          left: { style: "thin", color: { argb: color } },
          right: { style: "thin", color: { argb: color } },
        };
      };

      const applyHeaderStyle = (cell, fontSize = 10) => {
        cell.font = {
          name: "Noto Sans Devanagari",
          bold: true,
          color: { argb: "FF1A2A5C" },
          size: fontSize,
        };
        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFEEF2FF" },
        };
        applyCellBorder(cell, "FFCBD3E0");
      };

      const addMergedRow = (rowNumber, value, options = {}) => {
        ws.mergeCells(rowNumber, 1, rowNumber, TOTAL_COLUMNS);
        const row = ws.getRow(rowNumber);
        row.height = options.height || 22;
        const cell = row.getCell(1);
        cell.value = value;
        cell.font = options.font || {
          name: "Noto Sans Devanagari",
          size: 10,
          color: { argb: "FF1A2A5C" },
        };
        cell.alignment = options.alignment || {
          horizontal: "left",
          vertical: "middle",
          wrapText: true,
        };
        if (options.fill) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: options.fill },
          };
        }
        row.commit();
      };

      addMergedRow(
        1,
        "औद्योगिक फसलों के माहवार क्षेत्रफल / उत्पादन के आंकड़े",
        {
          height: 28,
          font: {
            name: "Noto Sans Devanagari",
            bold: true,
            size: 15,
            color: { argb: "FF2A4682" },
          },
        },
      );
      addMergedRow(2, `वर्ष ${context.financialYearLabel}`, {
        height: 22,
        font: {
          name: "Noto Sans Devanagari",
          bold: true,
          size: 11,
          color: { argb: "FF1A2A5C" },
        },
      });
      addMergedRow(
        3,
        `माह — ${context.periodLabel}     केंद्र: ${context.centerLabel}`,
        { height: 22 },
      );

      const row1 = ws.getRow(4);
      row1.height = 38;
      let col = 1;
      headerGroups.forEach((g) => {
        const cell = row1.getCell(col);
        cell.value = g.label;
        applyHeaderStyle(cell, 10);

        if (g.colspan === 1 && !g.hasSub) {
          ws.mergeCells(4, col, 5, col);
        } else if (g.colspan > 1) {
          ws.mergeCells(4, col, 4, col + g.colspan - 1);
        }
        col += g.colspan;
      });
      row1.commit();

      const row2 = ws.getRow(5);
      row2.height = 52;
      let subCol = 1;
      headerGroups.forEach((g) => {
        if (g.hasSub) {
          g.subHeaders.forEach((s) => {
            const cell = row2.getCell(subCol);
            cell.value = s;
            applyHeaderStyle(cell, 9);
            subCol++;
          });
        } else {
          subCol += g.colspan;
        }
      });
      row2.commit();

      const numberRow = ws.getRow(6);
      numberRow.height = 20;
      for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
        const cell = numberRow.getCell(column);
        cell.value = column;
        applyHeaderStyle(cell, 9);
      }
      numberRow.commit();

      let nextRow = 7;
      let recordIndex = 0;
      const writeRecordRow = (record) => {
        const values = buildRow(record, recordIndex++);
        const r = ws.getRow(nextRow++);
        r.height = 24;
        values.forEach((val, c) => {
          const cell = r.getCell(c + 1);
          cell.value = val;
          cell.font = { name: "Noto Sans Devanagari", size: 10 };
          cell.alignment = {
            horizontal: "center",
            vertical: "middle",
            wrapText: true,
          };
          applyCellBorder(cell);
        });
        r.commit();
      };
      fruitRecords.forEach(writeRecordRow);
      if (citrusRecords.length) {
        addMergedRow(nextRow++, "फल-नींबू प्रजाति", {
          height: 28,
          font: {
            name: "Noto Sans Devanagari",
            bold: true,
            size: 11,
            color: { argb: "FF1A2A5C" },
          },
          fill: "FFE7F1FF",
        });
        citrusRecords.forEach(writeRecordRow);
      }

      const totalRowNum = nextRow;
      const totalRow = ws.getRow(totalRowNum);
      totalRow.height = 25;
      const totals = [
        "योग—",
        "",
        ...INPUT_FIELDS.map((field) =>
          formatNumber(
            filteredRecords.reduce(
              (sum, record) => sum + (Number(record[field]) || 0),
              0,
            ),
          ),
        ),
        "—",
      ];
      totals.forEach((value, index) => {
        const cell = totalRow.getCell(index + 1);
        cell.value = value;
        cell.font = {
          name: "Noto Sans Devanagari",
          bold: true,
          size: 10,
          color: { argb: "FF1A2A5C" },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF0F4FF" },
        };
        cell.alignment = {
          horizontal: index === 0 ? "left" : "center",
          vertical: "middle",
          wrapText: true,
        };
        applyCellBorder(cell, "FFCBD3E0");
      });
      ws.mergeCells(totalRowNum, 1, totalRowNum, 2);
      totalRow.commit();

      const notesRow = totalRowNum + 2;
      addMergedRow(
        notesRow,
        `नोट— (1) गत माह तक के कुल क्षेत्रफल में माह ${context.notesPeriod} से पूर्व का क्षेत्रफल अंकित न किया जाए।`,
        {
          height: 32,
          font: {
            name: "Noto Sans Devanagari",
            size: 9,
            color: { argb: "FF444444" },
          },
        },
      );
      addMergedRow(
        notesRow + 1,
        `(2) कॉलम संख्या 6 (गत माह तक उत्पादन) के अन्तर्गत माह ${context.notesPeriod} से पूर्व का उत्पादन अंकित न किया जाए।`,
        {
          height: 32,
          font: {
            name: "Noto Sans Devanagari",
            size: 9,
            color: { argb: "FF444444" },
          },
        },
      );
      addMergedRow(
        notesRow + 2,
        `प्रभारी का नाम: ${context.prabhariLabel}`,
        {
          height: 24,
          font: {
            name: "Noto Sans Devanagari",
            bold: true,
            size: 10,
            color: { argb: "FF1A2A5C" },
          },
        },
      );
      addMergedRow(
        notesRow + 3,
        `हस्ताक्षर\nप्रभारी, उद्यान सचल दल केंद्र\n${context.centerLabel}`,
        {
          height: 52,
          font: {
            name: "Noto Sans Devanagari",
            size: 10,
            color: { argb: "FF1A2A5C" },
          },
          alignment: {
            horizontal: "right",
            vertical: "middle",
            wrapText: true,
          },
        },
      );

      const buffer = await wb.xlsx.writeBuffer();
      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `फल_प्रविष्टियां_${context.fileLabel}_${new Date().toISOString().split("T")[0]}.xlsx`,
      );
    } catch (error) {
      console.error("exportToExcel error:", error);
      alert("एक्सेल फाइल बनाने में त्रुटि हुई।");
    }
  };

  const exportToPDF = () => {
    let wrapper;
    try {
      const context = getExportContext();
      const headerGroups = getExportHeaderGroups(context.financialYearLabel);
      const { fruitRecords, citrusRecords } = getExportRecordGroups();
      wrapper = document.createElement("div");
      wrapper.style.padding = "16px";
      wrapper.style.fontFamily =
        "'Noto Sans Devanagari','Mangal',Arial,sans-serif";
      wrapper.style.color = "#000000";
      wrapper.style.background = "#ffffff";
      wrapper.style.border = "1px solid #dee2e6";
      wrapper.style.borderRadius = "6px";

      const title = document.createElement("h4");
      title.textContent = "औद्योगिक फसलों के माहवार क्षेत्रफल / उत्पादन के आंकड़े";
      title.style.textAlign = "left";
      title.style.margin = "0 0 14px 0";
      title.style.paddingBottom = "10px";
      title.style.borderBottom = "2px solid #2a4682";
      title.style.fontSize = "1.15rem";
      title.style.color = "#2a4682";
      title.style.fontWeight = "700";
      wrapper.appendChild(title);

      const meta = document.createElement("div");
      meta.style.marginBottom = "14px";
      meta.style.fontSize = "0.95rem";
      meta.style.color = "#333";
      [
        `वर्ष ${context.financialYearLabel}`,
        `माह — ${context.periodLabel}`,
        `केंद्र: ${context.centerLabel}`,
      ].forEach((text) => {
        const line = document.createElement("div");
        line.textContent = text;
        line.style.margin = "2px 0";
        meta.appendChild(line);
      });
      wrapper.appendChild(meta);

      const table = document.createElement("table");
      table.style.borderCollapse = "collapse";
      table.style.width = "100%";
      table.style.tableLayout = "fixed";
      table.style.fontSize = "10px";

      const colWidths = ["7%", "13%", "13%", "13%", "13%", "13%", "13%", "15%"];
      const styleHeader = (cell, background = "#eef2ff") => {
        cell.style.border = "1px solid #cbd3e0";
        cell.style.padding = "8px 6px";
        cell.style.backgroundColor = background;
        cell.style.setProperty("color", "#000", "important");
        cell.style.textAlign = "center";
        cell.style.fontWeight = "600";
        cell.style.fontSize = "0.82rem";
        cell.style.verticalAlign = "middle";
        cell.style.whiteSpace = "normal";
        cell.style.wordBreak = "break-word";
      };

      const thead = document.createElement("thead");
      const headerRow = document.createElement("tr");
      let colIdx = 0;
      headerGroups.forEach((g) => {
        const th = document.createElement("th");
        th.textContent = g.label;
        if (g.colspan === 1 && !g.hasSub) {
          th.rowSpan = 2;
          th.style.width = colWidths[colIdx];
        } else {
          th.colSpan = g.colspan;
          let groupWidth = 0;
          for (let k = 0; k < g.colspan; k += 1) {
            groupWidth += parseFloat(colWidths[colIdx + k]) || 0;
          }
          th.style.width = `${groupWidth}%`;
        }
        styleHeader(th);
        headerRow.appendChild(th);
        colIdx += g.colspan;
      });
      thead.appendChild(headerRow);

      const subHeaderRow = document.createElement("tr");
      let subColIdx = 0;
      headerGroups.forEach((g) => {
        if (g.hasSub) {
          g.subHeaders.forEach((s) => {
            const th = document.createElement("th");
            th.textContent = s;
            th.style.width = colWidths[subColIdx];
            styleHeader(th);
            subHeaderRow.appendChild(th);
            subColIdx += 1;
          });
        } else {
          subColIdx += g.colspan;
        }
      });
      thead.appendChild(subHeaderRow);

      const numberRow = document.createElement("tr");
      for (let column = 1; column <= TOTAL_COLUMNS; column += 1) {
        const th = document.createElement("th");
        th.textContent = column;
        styleHeader(th);
        numberRow.appendChild(th);
      }
      thead.appendChild(numberRow);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      const appendRecordRow = (record, index) => {
        const row = document.createElement("tr");
        const cells = buildRow(record, index);
        cells.forEach((text, ci) => {
          const td = document.createElement("td");
          td.textContent = text;
          td.style.border = "1px solid #e0e4ea";
          td.style.padding = "6px 8px";
          td.style.textAlign = "center";
          td.style.verticalAlign = "middle";
          td.style.whiteSpace = "normal";
          td.style.wordBreak = "break-word";
          td.style.fontSize = "10px";
          td.style.width = colWidths[ci];
          row.appendChild(td);
        });
        tbody.appendChild(row);
      };
      fruitRecords.forEach(appendRecordRow);
      if (citrusRecords.length) {
        const groupRow = document.createElement("tr");
        const groupHeading = document.createElement("td");
        groupHeading.colSpan = TOTAL_COLUMNS;
        groupHeading.textContent = "फल-नींबू प्रजाति";
        groupHeading.style.border = "1px solid #cbd3e0";
        groupHeading.style.padding = "8px 12px";
        groupHeading.style.backgroundColor = "#e7f1ff";
        groupHeading.style.color = "#1a2a5c";
        groupHeading.style.fontWeight = "700";
        groupHeading.style.textAlign = "left";
        groupRow.appendChild(groupHeading);
        tbody.appendChild(groupRow);
      }
      citrusRecords.forEach((record, index) =>
        appendRecordRow(record, fruitRecords.length + index),
      );

      const totalRow = document.createElement("tr");
      totalRow.className = "vegetable-report-total";
      const totalLabel = document.createElement("td");
      totalLabel.colSpan = 2;
      totalLabel.textContent = "योग—";
      totalRow.appendChild(totalLabel);
      INPUT_FIELDS.forEach((field) => {
        const td = document.createElement("td");
        td.textContent = formatNumber(
          filteredRecords.reduce(
            (sum, record) => sum + (Number(record[field]) || 0),
            0,
          ),
        );
        totalRow.appendChild(td);
      });
      const totalRemarks = document.createElement("td");
      totalRemarks.textContent = "—";
      totalRow.appendChild(totalRemarks);
      Array.from(totalRow.cells).forEach((cell) => {
        cell.style.border = "1px solid #cbd3e0";
        cell.style.padding = "8px 6px";
        cell.style.backgroundColor = "#f0f4ff";
        cell.style.color = "#1a2a5c";
        cell.style.fontWeight = "700";
        cell.style.textAlign = "center";
      });
      tbody.appendChild(totalRow);

      if (!filteredRecords.length) {
        const emptyRow = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = TOTAL_COLUMNS;
        td.textContent = "इस चयन के लिए कोई प्रविष्टि उपलब्ध नहीं है।";
        td.style.textAlign = "center";
        td.style.padding = "14px";
        td.style.border = "1px solid #e0e4ea";
        emptyRow.appendChild(td);
        tbody.appendChild(emptyRow);
      }
      table.appendChild(tbody);
      wrapper.appendChild(table);

      const notes = document.createElement("div");
      notes.style.margin = "12px 0";
      notes.style.fontSize = "0.85rem";
      notes.style.color = "#444";
      notes.style.lineHeight = "1.6";
      const firstNote = document.createElement("div");
      firstNote.textContent =
        `नोट— (1) कॉलम संख्या 3 (गत माह तक बुवाई / रोपण के अन्तर्गत क्षेत्रफल) में माह ${context.notesPeriod} से पूर्व बुवाई / रोपण का क्षेत्रफल अंकित न किया जाए।`;
      const secondNote = document.createElement("div");
      secondNote.textContent =
        `(2) कॉलम संख्या 6 (गत माह तक उत्पादन) के अन्तर्गत माह ${context.notesPeriod} से पूर्व का उत्पादन अंकित न किया जाए।`;
      notes.append(firstNote, secondNote);
      wrapper.appendChild(notes);

      const footer = document.createElement("div");
      footer.style.marginTop = "14px";
      footer.style.fontSize = "0.9rem";
      footer.style.color = "#2a4682";
      footer.style.fontWeight = "600";
      footer.textContent = `प्रभारी का नाम: ${context.prabhariLabel}`;
      wrapper.appendChild(footer);

      const signature = document.createElement("div");
      signature.style.marginTop = "14px";
      signature.style.fontSize = "0.9rem";
      signature.style.textAlign = "right";
      signature.style.lineHeight = "1.7";
      signature.innerText =
        `हस्ताक्षर\nप्रभारी, उद्यान सचल दल केंद्र\n${context.centerLabel}`;
      wrapper.appendChild(signature);

      document.body.appendChild(wrapper);

      const opt = {
        margin: 8,
        filename: `फल_प्रविष्टियां_${context.fileLabel}_${new Date().toISOString().split("T")[0]}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
          windowWidth: wrapper.scrollWidth,
          windowHeight: wrapper.scrollHeight,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
        pagebreak: { mode: ["css", "legacy"] },
      };

      html2pdf()
        .set(opt)
        .from(wrapper)
        .save()
        .then(() => {
          if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
        })
        .catch((err) => {
          console.error(err);
          if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
        });
    } catch (error) {
      console.error("exportToPDF error:", error);
      alert("PDF बनाने में त्रुटि हुई।");
      if (wrapper && document.body.contains(wrapper))
        document.body.removeChild(wrapper);
    }
  };

  const renderNumericCell = (record, field) =>
    editingId === record.id ? (
      <Form.Control
        aria-label={INPUT_LABELS[field]}
        type="number"
        min="0"
        step="0.01"
        value={editingRecord?.[field] ?? ""}
        onChange={(e) => updateEditingRecord(field, e.target.value)}
        style={{ minWidth: "105px" }}
      />
    ) : (
      formatNumber(record[field])
    );

  const entryYearFromMonth = (financialYear, month) => {
    if (!financialYear || !month) return "";
    const [startYear, endYear] = financialYear.split("-").map(Number);
    const monthIndex = MONTHS.indexOf(month);
    return monthIndex >= 0 && monthIndex < 3 ? endYear : startYear;
  };

  const handleCenterChange = (center) => {
    setSelectedCenter(center);
    setFilterFinancialYears([]);
    setFilterMonths([]);
    setFilterVegetables([]);
    setDrafts(
      components.map((component) =>
        createDraft(
          component.id,
          component.sub_investment_name,
          component.investment_name,
        ),
      ),
    );
    setSelectedIds([]);
    setEditingId(null);
  };

  return (
    <Container fluid className="px-3" style={{ paddingTop: "75px" }} ref={formRef}>
      <Card className="border-0 shadow-sm mb-3">
        <div className="report-clean-card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
          <h4
            style={{
              fontSize: "1.15rem",
              fontWeight: 700,
              margin: 0,
            }}
          >
            प्रशासन: फल मासिक रिपोर्ट - बल्क एंट्री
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
                setFilterFinancialYears([]);
                setFilterMonths([]);
                setFilterVegetables([]);
                setSelectedReportCenters([]);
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
        <Alert
          variant={message.type}
          dismissible
          onClose={() => setMessage({ type: "", text: "" })}
        >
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
                onChange={(e) => handleCenterChange(e.target.value)}
                disabled={loadingCenters}
              >
                <option value="">-- केंद्र चुनें --</option>
                {centers.map((center) => (
                  <option key={center} value={center}>
                    {center}
                  </option>
                ))}
              </Form.Select>
              {loadingCenters && <Form.Text className="text-muted">केंद्र लोड हो रहे हैं...</Form.Text>}
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>वित्तीय वर्ष</Form.Label>
              <Form.Select
                value={entryFinancialYear}
                onChange={(event) => setEntryFinancialYear(event.target.value)}
              >
                {Array.from({ length: 6 }, (_, index) => {
                  const currentYear = Number(getCurrentFinancialYear().slice(0, 4));
                  const startYear = currentYear - 3 + index;
                  return `${startYear}-${startYear + 1}`;
                }).map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>माह <span className="text-danger">*</span></Form.Label>
              <Form.Select
                value={entryMonth}
                onChange={(event) => {
                  setEntryMonth(event.target.value);
                  if (fieldErrors.entryMonth) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.entryMonth;
                      return next;
                    });
                  }
                }}
                isInvalid={!!fieldErrors.entryMonth}
              >
                <option value="">माह चुनें</option>
                {MONTHS.map((month) => (
                  <option key={month} value={month}>{month}</option>
                ))}
              </Form.Select>
              {fieldErrors.entryMonth && (
                <div className="invalid-feedback d-block" style={{ fontSize: "0.75rem", marginTop: "2px" }}>
                  {fieldErrors.entryMonth}
                </div>
              )}
            </Form.Group>
          </Col>
          <Col md={2}>
            <Form.Group>
              <Form.Label>प्रभारी का नाम <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="text"
                value={prabhariName}
                onChange={(event) => {
                  setPrabhariName(event.target.value);
                  if (fieldErrors.prabhariName) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.prabhariName;
                      return next;
                    });
                  }
                }}
                placeholder="प्रभारी का नाम"
                className="vegetable-report-input"
                isInvalid={!!fieldErrors.prabhariName}
              />
              {fieldErrors.prabhariName && (
                <div className="invalid-feedback d-block" style={{ fontSize: "0.75rem", marginTop: "2px" }}>
                  {fieldErrors.prabhariName}
                </div>
              )}
            </Form.Group>
          </Col>
        </Row>
      )}

      {/* Excel Bulk Upload Section */}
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
                  accept=".xlsx,.xls"
                  onChange={handleFileSelect}
                  disabled={uploading || !selectedCenter}
                />
                <Form.Text className="text-muted">
                  पहले केंद्र चुनें, फिर उसी केंद्र के टेम्पलेट फॉर्मेट में .xlsx फाइल अपलोड करें।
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
                disabled={uploading || uploadPreview.length === 0 || uploadErrors.length > 0}
                className="w-100"
              >
                {uploading ? (
                  <>
                    <Spinner as="span" size="sm" animation="border" className="me-1" />
                    अपलोड हो रहा है...
                  </>
                ) : (
                  <>
                    <FaUpload /> अपलोड करें ({uploadPreview.length})
                  </>
                )}
              </Button>
            </Col>
            <Col md={4}>
              {uploadErrors.length > 0 && (
                <Alert variant="danger" className="mb-0 py-2" style={{ fontSize: "0.8rem" }}>
                  <strong>त्रुटियां:</strong>
                  <ul className="mb-0 mt-1" style={{ paddingLeft: "1.2rem" }}>
                    {uploadErrors.slice(0, 5).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                    {uploadErrors.length > 5 && <li>... और {uploadErrors.length - 5} त्रुटियां</li>}
                  </ul>
                </Alert>
              )}
              {uploadErrors.length === 0 && uploadPreview.length > 0 && (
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
                <span>
                  {uploadProgress.completedRows} / {uploadProgress.totalRows} पंक्तियां
                  ({uploadProgressPercent}%)
                </span>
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

          {/* Preview Table */}
          {uploadPreview.length > 0 && (
            <div className="table-responsive mt-3" style={{ maxHeight: "300px", overflowY: "auto" }}>
              <div className="bg-light border rounded p-2 mb-2 small">
                <strong>सामान्य विवरण:</strong>{" "}
                केंद्र: {uploadPreview[0].centerName} | प्रभारी का नाम:{" "}
                {uploadPreview[0].prabhari_ka_naam} | माह: {uploadPreview[0].month} |
                {" "}वित्तीय वर्ष: {uploadPreview[0].financial_year}
              </div>
              <Table bordered size="sm" className="table-striped" style={{ fontSize: "0.75rem" }}>
                <thead className="table-light sticky-top">
                  <tr>
                    <th>क्र.सं.</th>
                    <th>फल</th>
                    <th>वर्तमान माह में नवरोपित क्षेत्रफल</th>
                    <th>गत माह तक का कुल क्षेत्रफल</th>
                    <th>क्षतिग्रस्त क्षेत्रफल</th>
                    <th>वर्तमान माह उत्पादन</th>
                    <th>गत माह तक उत्पादन</th>
                    <th>अभ्युक्ति</th>
                  </tr>
                </thead>
                <tbody>
                  {uploadPreview.map((data, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{data.fruit}</td>
                      <td>{data.current_month_planted_area}</td>
                      <td>{data.previous_month_total_area}</td>
                      <td>{data.damaged_area}</td>
                      <td>{data.current_month_production}</td>
                      <td>{data.previous_month_production}</td>
                      <td>{data.remarks || "—"}</td>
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
              {loadingComponents ? (
                <div className="text-center py-4">
                  <Spinner animation="border" role="status" />
                </div>
              ) : components.length === 0 ? (
                <Alert variant="warning" className="mb-0">
                  component-list API में कोई फल उपलब्ध नहीं है।
                </Alert>
              ) : (
                <>
                  <div className="vegetable-report-sheet-wrap">
                    <div className="vegetable-report-sheet">
                      <div className="vegetable-report-title">
                        {/* <strong>अ</strong> */}
                        <h4 style={{ fontSize: "1.15rem", fontWeight: 700, margin: 0, color: "#2a4682" }}>
                          औद्योगिक फसलों के माहवार क्षेत्रफल / उत्पादन के आंकड़े
                        </h4>
                        <div className="d-flex flex-wrap justify-content-around align-items-center gap-2">
                          <div>वर्ष <strong>{financialYearShort}</strong></div>
                          <div>
                            माह — <strong>
                              {reportMonthLabel} {entryYearFromMonth(entryFinancialYear, entryMonth)}
                            </strong>
                          </div>
                          <div>केंद्र: <strong>{selectedCenter}</strong></div>
                        </div>
                      </div>
                      <Table bordered size="sm" className="admin-vegetable-report-table">
                        <thead className="table-light">
                          <tr>
                            <th rowSpan={2}>क्र.सं.</th>
                            <th rowSpan={2}>फल <span className="text-danger">*</span></th>
                            <th colSpan={3}>क्षेत्रफल (हेक्टेयर) <span className="text-danger">*</span></th>
                            <th colSpan={2}>उत्पादन (क्विंटल) ({financialYearShort}) <span className="text-danger">*</span></th>
                            <th rowSpan={2}>अभ्युक्ति</th>
                          </tr>
                          <tr>
                            <th>गत माह तक का कुल क्षेत्रफल</th>
                            <th>वर्तमान माह में नवरोपित क्षेत्रफल</th>
                            <th style={{ minWidth: "130px", width: "15%" }}>माह में कीट-व्याधि, सूखा, बाढ़ आदि से क्षेत्रफल की क्षति</th>
                            <th>वर्तमान माह उत्पादन</th>
                            <th>गत माह तक उत्पादन</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const fruitDrafts = drafts.filter(
                              (draft) => draft.investmentName === "फल",
                            );
                            const citrusDrafts = drafts.filter(
                              (draft) =>
                                draft.investmentName === "फल-नींबू प्रजाति",
                            );
                            const renderDraftRow = (draft, index) => (
                              <tr key={draft.key}>
                                <td>{index + 1}</td>
                                <td>{draft.fruit}</td>
                                {INPUT_FIELDS.map((field) => (
                                  <td key={field}>
                                    {renderDraftInput(draft, field)}
                                  </td>
                                ))}
                                <td>
                                  <div>
                                    <Form.Control
                                      aria-label={`${draft.fruit} - अभ्युक्ति`}
                                      value={draft.remarks}
                                      onChange={(event) => {
                                        updateDraft(
                                          draft.key,
                                          "remarks",
                                          event.target.value,
                                        );
                                        if (fieldErrors[draft.key]?.remarks) {
                                          setFieldErrors((previous) => {
                                            const next = { ...previous };
                                            if (next[draft.key]) {
                                              const nextDraftErrors = {
                                                ...next[draft.key],
                                              };
                                              delete nextDraftErrors.remarks;
                                              if (
                                                Object.keys(nextDraftErrors)
                                                  .length === 0
                                              ) {
                                                delete next[draft.key];
                                              } else {
                                                next[draft.key] = nextDraftErrors;
                                              }
                                            }
                                            return next;
                                          });
                                        }
                                      }}
                                      className="vegetable-report-input"
                                      isInvalid={
                                        !!fieldErrors[draft.key]?.remarks
                                      }
                                    />
                                    {fieldErrors[draft.key]?.remarks && (
                                      <div
                                        className="invalid-feedback d-block"
                                        style={{
                                          fontSize: "0.75rem",
                                          marginTop: "2px",
                                        }}
                                      >
                                        {fieldErrors[draft.key].remarks}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                            const groupTotalRow = (groupDrafts, label) => (
                              <tr
                                className="vegetable-report-total"
                                key={label}
                              >
                                <td colSpan={2} className="text-end">
                                  {label}—
                                </td>
                                {INPUT_FIELDS.map((field) => (
                                  <td key={field} className="text-center">
                                    {sumDraftListField(
                                      groupDrafts,
                                      field,
                                    ).toFixed(2)}
                                  </td>
                                ))}
                                <td className="text-center">—</td>
                              </tr>
                            );

                            return (
                              <>
                                {fruitDrafts.map(renderDraftRow)}
                                {citrusDrafts.length > 0 && (
                                  <tr
                                    className="vegetable-report-group-heading"
                                    key="citrus-heading"
                                  >
                                    <td
                                      colSpan={8}
                                      style={{
                                        fontWeight: 700,
                                        textAlign: "left",
                                        padding: "8px 12px",
                                        backgroundColor: "#e7f1ff",
                                        borderTop: "2px solid #2a4682",
                                        borderBottom: "2px solid #2a4682",
                                        color: "#1a2a5c",
                                      }}
                                    >
                                      <strong>फल-नींबू प्रजाति</strong>
                                    </td>
                                  </tr>
                                )}
                                {citrusDrafts.map(renderDraftRow)}
                                {citrusDrafts.length > 0 &&
                                  groupTotalRow(
                                    citrusDrafts,
                                    "फल-नींबू प्रजाति योग",
                                  )}
                                <tr
                                  className="vegetable-report-total"
                                  key="overall-total"
                                >
                                  <td colSpan={2} className="text-end">
                                    कुल योग—
                                  </td>
                                  {INPUT_FIELDS.map((field) => (
                                    <td key={field} className="text-center">
                                      {sumDraftField(field).toFixed(2)}
                                    </td>
                                  ))}
                                  <td className="text-center">—</td>
                                </tr>
                              </>
                            );
                          })()}
                        </tbody>
                      </Table>
                      <div className="vegetable-report-notes">
                        <div>
                          नोट— (1) गत माह तक के कुल क्षेत्रफल में माह <strong>{reportMonthLabel} {entryYearFromMonth(entryFinancialYear, entryMonth)}</strong> से पूर्व का क्षेत्रफल अंकित न किया जाए।
                        </div>
                        <div>
                          (2) कॉलम संख्या 6 (गत माह तक उत्पादन) के अन्तर्गत माह <strong>{reportMonthLabel} {entryYearFromMonth(entryFinancialYear, entryMonth)}</strong> से पूर्व का उत्पादन अंकित न किया जाए।
                        </div>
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
                    disabled={submitting || !selectedCenter}
                    className=" mt-3"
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
            <strong>
              सेव की गई फल प्रविष्टियां
              {selectedReportCenters.length
                ? ` - ${selectedReportCenters.join(", ")}`
                : " - सभी केंद्र"}
            </strong>
            <div className="d-flex flex-wrap gap-2 align-items-center">
              <Button
                variant="outline-success"
                size="sm"
                disabled={!filteredRecords.length}
                onClick={exportToExcel}
              >
                <FaFileExcel /> Excel
              </Button>
              <Button
                variant="outline-danger"
                size="sm"
                disabled={!filteredRecords.length}
                onClick={exportToPDF}
              >
                <FaFilePdf /> PDF
              </Button>
              <Button
                variant="outline-danger"
                size="sm"
                disabled={!selectedIds.length || submitting}
                onClick={handleDeleteSelected}
                style={{ color: "white" }}
              >
                <FaTrash /> चयनित हटाएं ({selectedIds.length})
              </Button>
            </div>
          </Card.Header>
          <Card.Body>
            <div className="row g-3 mb-3">
              <Form.Group className="col-12 col-md-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-1">
                  <Form.Label className="mb-0">केंद्र से छांटें</Form.Label>
                  <MultiSelectActions
                    disabled={loadingRecords || !centerFilterOptions.length}
                    onSelectAll={() =>
                      handleReportCenterFilterChange(uploadedCenters)
                    }
                    onDeselectAll={() => handleReportCenterFilterChange([])}
                  />
                </div>
                <Select
                  isMulti
                  isClearable
                  closeMenuOnSelect={false}
                  options={centerFilterOptions}
                  value={selectedCenterOptions}
                  onChange={(options) =>
                    handleReportCenterFilterChange(
                      (options || []).map((option) => option.value),
                    )
                  }
                  isDisabled={loadingRecords}
                  placeholder="सभी केंद्र"
                  noOptionsMessage={() => "कोई अपलोडेड केंद्र उपलब्ध नहीं है"}
                  className="small-fonts"
                  classNamePrefix="report-multiselect"
                  components={{ Option: CheckboxSelectOption }}
                  hideSelectedOptions={false}
                />
              </Form.Group>
              <Form.Group className="col-12 col-md-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-1">
                  <Form.Label className="mb-0">वित्तीय वर्ष से छांटें</Form.Label>
                  <MultiSelectActions
                    disabled={loadingRecords || !financialYearOptions.length}
                    onSelectAll={() =>
                      setFilterFinancialYears(uniqueFinancialYears)
                    }
                    onDeselectAll={() => setFilterFinancialYears([])}
                  />
                </div>
                <Select
                  isMulti
                  isClearable
                  closeMenuOnSelect={false}
                  hideSelectedOptions={false}
                  options={financialYearOptions}
                  value={selectedFinancialYearOptions}
                  onChange={(options) =>
                    setFilterFinancialYears(
                      (options || []).map((option) => option.value),
                    )
                  }
                  isDisabled={loadingRecords}
                  placeholder="सभी वित्तीय वर्ष"
                  noOptionsMessage={() => "कोई वित्तीय वर्ष उपलब्ध नहीं है"}
                  className="small-fonts"
                  classNamePrefix="report-multiselect"
                  components={{ Option: CheckboxSelectOption }}
                />
              </Form.Group>
              <Form.Group className="col-12 col-md-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-1">
                  <Form.Label className="mb-0">माह से छांटें</Form.Label>
                  <MultiSelectActions
                    disabled={loadingRecords || !monthOptions.length}
                    onSelectAll={() => setFilterMonths(uniqueMonths)}
                    onDeselectAll={() => setFilterMonths([])}
                  />
                </div>
                <Select
                  isMulti
                  isClearable
                  closeMenuOnSelect={false}
                  hideSelectedOptions={false}
                  options={monthOptions}
                  value={selectedMonthOptions}
                  onChange={(options) =>
                    setFilterMonths((options || []).map((option) => option.value))
                  }
                  isDisabled={loadingRecords}
                  placeholder="सभी माह"
                  noOptionsMessage={() => "कोई माह उपलब्ध नहीं है"}
                  className="small-fonts"
                  classNamePrefix="report-multiselect"
                  components={{ Option: CheckboxSelectOption }}
                />
              </Form.Group>
              <Form.Group className="col-12 col-md-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-1">
                  <Form.Label className="mb-0">फल के नाम से छांटें</Form.Label>
                  <MultiSelectActions
                    disabled={loadingRecords || !vegetableOptions.length}
                    onSelectAll={() => setFilterVegetables(uniqueVegetables)}
                    onDeselectAll={() => setFilterVegetables([])}
                  />
                </div>
                <Select
                  isMulti
                  isClearable
                  closeMenuOnSelect={false}
                  hideSelectedOptions={false}
                  options={vegetableOptions}
                  value={selectedVegetableOptions}
                  onChange={(options) =>
                    setFilterVegetables(
                      (options || []).map((option) => option.value),
                    )
                  }
                  isDisabled={loadingRecords}
                  placeholder="सभी सब्जियां"
                  noOptionsMessage={() => "कोई फल उपलब्ध नहीं है"}
                  className="small-fonts"
                  classNamePrefix="report-multiselect"
                  components={{ Option: CheckboxSelectOption }}
                />
              </Form.Group>
              <Form.Group className="col-12 col-md-3">
                <Form.Label>&nbsp;</Form.Label>
                <Button variant="light" size="sm" onClick={() => {
                  setSelectedReportCenters([]);
                  setFilterFinancialYears([]);
                  setFilterMonths([]);
                  setFilterVegetables([]);
                }} className="w-100">
                  फिल्टर रीसेट
                </Button>
              </Form.Group>
            </div>

            {loadingRecords ? (
              <div className="text-center py-4">
                <Spinner animation="border" role="status" />
              </div>
            ) : (
              <div className="table-responsive">
                <Table
                  bordered
                  hover
                  size="sm"
                  className="align-middle"
                  style={{ tableLayout: "fixed", width: "100%" }}
                >
                  <thead className="table-light">
                    <tr>
                      <th
                        rowSpan={2}
                        className="align-middle text-center"
                        style={{ width: "4%" }}
                      >
                        <Form.Check
                          aria-label="दिख रही सभी प्रविष्टियां चुनें"
                          checked={
                            filteredRecords.length > 0 &&
                            filteredRecords.every((record) =>
                              selectedIds.includes(record.id),
                            )
                          }
                          onChange={toggleAllVisible}
                        />
                      </th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "4%" }}>
                        क्र.सं.
                      </th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "10%" }}>
                        केंद्र
                      </th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "12%" }}>
                        फल
                      </th>
                      <th
                        colSpan={3}
                        className="text-center"
                        style={{ background: "#2a4682", color: "#fff", width: "29%" }}
                      >
                        क्षेत्रफल (हेक्टेयर)
                      </th>
                      <th
                        colSpan={2}
                        className="text-center"
                        style={{ background: "#2a4682", color: "#fff", width: "20%" }}
                      >
                        उत्पादन (क्विंटल)
                      </th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "12%" }}>
                        टिप्पणी
                      </th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "7%" }}>माह</th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "8%" }}>
                        वित्तीय वर्ष
                      </th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "8%" }}>
                        प्रभारी का नाम
                      </th>
                      <th rowSpan={2} className="align-middle text-center" style={{ width: "9%" }}>
                        कार्यवाही
                      </th>
                    </tr>
                    <tr style={{ background: "#3a5ba0", color: "#fff" }}>
                      <th className="text-center" style={{ color: "#fff", width: "10%" }}>
                        गत माह तक का कुल क्षेत्रफल
                      </th>
                      <th className="text-center" style={{ color: "#fff", width: "10%" }}>
                        वर्तमान माह में नवरोपित क्षेत्रफल
                      </th>
                      <th className="text-center" style={{ color: "#fff", width: "12%" }}>
                        क्षतिग्रस्त क्षेत्रफल
                      </th>
                      <th className="text-center" style={{ color: "#fff", width: "10%" }}>
                        वर्तमान माह उत्पादन
                      </th>
                      <th className="text-center" style={{ color: "#fff", width: "10%" }}>
                        गत माह तक उत्पादन
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((record, index) => (
                      <tr key={record.id}>
                        <td>
                          <Form.Check
                            aria-label={`${record.fruit} प्रविष्टि चुनें`}
                            checked={selectedIds.includes(record.id)}
                            onChange={() => toggleSelected(record.id)}
                          />
                        </td>
                        <td>{index + 1}</td>
                        <td>{record.center_name}</td>
                        <td>{record.fruit}</td>
                        <td>{renderNumericCell(record, INPUT_FIELDS[0])}</td>
                        <td>{renderNumericCell(record, INPUT_FIELDS[1])}</td>
                        <td>{renderNumericCell(record, INPUT_FIELDS[2])}</td>
                        <td>{renderNumericCell(record, INPUT_FIELDS[3])}</td>
                        <td>{renderNumericCell(record, INPUT_FIELDS[4])}</td>
                        <td>
                          {editingId === record.id ? (
                            <Form.Control
                              aria-label="टिप्पणी"
                              value={editingRecord?.remarks ?? ""}
                              onChange={(e) =>
                                updateEditingRecord("remarks", e.target.value)
                              }
                              style={{ minWidth: "140px" }}
                            />
                          ) : (
                            record.remarks || "—"
                          )}
                        </td>
                        <td>{record.month}</td>
                        <td>{record.financial_year}</td>
                        <td>{record.prabhari_ka_naam}</td>
                        <td className="text-nowrap">
                          {editingId === record.id ? (
                            <>
                              <Button
                                size="sm"
                                variant="success"
                                className="me-1"
                                disabled={submitting}
                                onClick={() => handleUpdate(record)}
                              >
                                <FaEdit /> सेव
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                disabled={submitting}
                                onClick={() => {
                                  setEditingId(null);
                                  setEditingRecord(null);
                                }}
                              >
                                रद्द
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline-primary"
                              disabled={submitting}
                              onClick={() => startEditing(record)}
                            >
                              <FaEdit /> संपादित करें
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!filteredRecords.length && (
                      <tr>
                        <td colSpan={14} className="text-center text-muted py-4">
                          इस चयन के लिए कोई प्रविष्टि उपलब्ध नहीं है।
                        </td>
                      </tr>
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

export default AdminFruitReport;
