import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Form,
  Row,
  Spinner,
  Tab,
  Tabs,
  Table,
} from "react-bootstrap";
import {
  FaEdit,
  FaFileExcel,
  FaFilePdf,
  FaPlus,
  FaSave,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import * as XLSX from "xlsx";
import html2pdf from "html2pdf.js";

const API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/training/";
const CENTERS_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/get-centers/";

const MONTHS = [
  ["January", "जनवरी"],
  ["February", "फ़रवरी"],
  ["March", "मार्च"],
  ["April", "अप्रैल"],
  ["May", "मई"],
  ["June", "जून"],
  ["July", "जुलाई"],
  ["August", "अगस्त"],
  ["September", "सितंबर"],
  ["October", "अक्टूबर"],
  ["November", "नवंबर"],
  ["December", "दिसंबर"],
];

const EXCEL_FIELDS = [
  "subject",
  "month",
  "centre_name",
  "mobile_number",
  "address",
  "farmer_name",
];

const FIELD_LABELS = {
  subject: "विषय",
  month: "माह",
  centre_name: "केंद्र का नाम",
  mobile_number: "मोबाइल नंबर",
  address: "पता",
  farmer_name: "किसान का नाम",
};

const BUTTON_STYLE = { fontSize: "12px" };

const EMPTY_FORM = {
  subject: "",
  month: "",
  centre_name: "",
  mobile_number: "",
  address: "",
  farmer_name: "",
};

const getItems = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];

const getRecordId = (record) => record?.id ?? record?.training_id ?? record?.pk;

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
  if (typeof data === "string" && data.trim()) {
    if (/<!doctype html|<html/i.test(data)) return fallback;
    return data;
  }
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

const CenterTrainingRegistration = () => {
  const [records, setRecords] = useState([]);
  const [centers, setCenters] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [activeTab, setActiveTab] = useState("saved");
  const [loading, setLoading] = useState(true);
  const [loadingCenters, setLoadingCenters] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [selectedIds, setSelectedIds] = useState([]);
  const [excelRows, setExcelRows] = useState([]);
  const [excelErrors, setExcelErrors] = useState([]);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(API_URL);
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "प्रशिक्षण पंजीकरण सूची प्राप्त नहीं हो सकी।"),
        );
      }

      const loadedRecords = getItems(data);
      setRecords(loadedRecords);
      setSelectedIds((current) =>
        current.filter((id) =>
          loadedRecords.some((record) => getRecordId(record) === id),
        ),
      );
      return true;
    } catch (error) {
      setMessage({
        type: "danger",
        text: error.message || "प्रशिक्षण पंजीकरण सूची प्राप्त नहीं हो सकी।",
      });
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    let active = true;

    const loadCenters = async () => {
      try {
        const response = await fetch(CENTERS_URL);
        const data = await readResponse(response);

        if (!response.ok) {
          throw new Error(
            getErrorMessage(data, "केंद्रों की सूची प्राप्त नहीं हो सकी।"),
          );
        }

        const centerList = Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data)
            ? data
            : [];

        if (active) {
          setCenters(
            [...new Set(centerList.map((center) => String(center).trim()).filter(Boolean))]
              .sort((first, second) => first.localeCompare(second)),
          );
        }
      } catch (error) {
        if (active) {
          setMessage({
            type: "danger",
            text: error.message || "केंद्रों की सूची प्राप्त नहीं हो सकी।",
          });
        }
      } finally {
        if (active) setLoadingCenters(false);
      }
    };

    loadCenters();
    return () => {
      active = false;
    };
  }, []);

  const handleChange = ({ target: { name, value } }) => {
    setFormData((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: "" }));
  };

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setFieldErrors({});
    setEditingId(null);
  };

  const openNewRegistrationTab = () => {
    resetForm();
    setMessage({ type: "", text: "" });
    setActiveTab("new");
  };

  const validateForm = () => {
    const errors = {};
    const requiredFields = [
      ["subject", "विषय"],
      ["month", "माह"],
      ["centre_name", "केंद्र का नाम"],
      ["mobile_number", "मोबाइल नंबर"],
      ["address", "पता"],
      ["farmer_name", "किसान का नाम"],
    ];

    requiredFields.forEach(([key, label]) => {
      if (!String(formData[key]).trim()) {
        errors[key] = `${label} आवश्यक है।`;
      }
    });

    if (!errors.month && !MONTHS.some(([month]) => month === formData.month)) {
      errors.month = "मान्य माह चुनें।";
    }

    if (!errors.centre_name && !centers.includes(formData.centre_name)) {
      errors.centre_name = "मान्य केंद्र का नाम चुनें।";
    }

    if (
      !errors.mobile_number &&
      !/^[6-9]\d{9}$/.test(formData.mobile_number.trim())
    ) {
      errors.mobile_number = "वैध 10 अंकों का मोबाइल नंबर दर्ज करें।";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage({ type: "", text: "" });
    if (!validateForm()) return;

    try {
      setSubmitting(true);

      const payload = Object.fromEntries(
        Object.entries(formData).map(([key, value]) => [key, value.trim()]),
      );
      const isEditing = editingId !== null;
      const requestPayload = isEditing
        ? { id: editingId, ...payload }
        : payload;
      const response = await fetch(API_URL, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(
            data,
            isEditing
              ? "प्रशिक्षण पंजीकरण अपडेट नहीं हो सका।"
              : "प्रशिक्षण पंजीकरण सहेजा नहीं जा सका।",
          ),
        );
      }

      if (isEditing) {
        setRecords((current) =>
          current.map((record) =>
            getRecordId(record) === editingId
              ? {
                  ...record,
                  ...requestPayload,
                  ...(data && typeof data === "object" ? data : {}),
                }
              : record,
          ),
        );
      } else {
        const savedRecord =
          data && typeof data === "object" ? data : { ...payload };
        setRecords((current) => [savedRecord, ...current]);
      }

      setMessage({
        type: "success",
        text: isEditing
          ? "प्रशिक्षण पंजीकरण सफलतापूर्वक अपडेट हुआ।"
          : "प्रशिक्षण पंजीकरण सफलतापूर्वक सहेजा गया।",
      });
      resetForm();
      setActiveTab("saved");
    } catch (error) {
      setMessage({
        type: "danger",
        text: error.message || "प्रशिक्षण पंजीकरण सहेजा नहीं जा सका।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (record) => {
    const id = getRecordId(record);
    if (id === null || id === undefined) {
      setMessage({
        type: "danger",
        text: "इस रिकॉर्ड का पहचान नंबर उपलब्ध नहीं है।",
      });
      return;
    }

    setEditingId(id);
    setFormData({
      subject: record.subject ?? "",
      month: record.month ?? "",
      centre_name: record.centre_name ?? "",
      mobile_number: record.mobile_number ?? "",
      address: record.address ?? "",
      farmer_name: record.farmer_name ?? "",
    });
    setFieldErrors({});
    setMessage({ type: "", text: "" });
    setActiveTab("new");
  };

  const handleDelete = async (record) => {
    const id = getRecordId(record);
    if (id === null || id === undefined) {
      setMessage({
        type: "danger",
        text: "इस रिकॉर्ड का पहचान नंबर उपलब्ध नहीं है।",
      });
      return;
    }

    if (!window.confirm("क्या आप इस प्रशिक्षण पंजीकरण को हटाना चाहते हैं?")) {
      return;
    }

    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await fetch(API_URL, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });
      const data = await readResponse(response);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "प्रशिक्षण पंजीकरण हटाया नहीं जा सका।"),
        );
      }

      setRecords((current) =>
        current.filter((item) => getRecordId(item) !== id),
      );
      setSelectedIds((current) => current.filter((selectedId) => selectedId !== id));
      if (editingId === id) resetForm();
      setMessage({
        type: "success",
        text: "प्रशिक्षण पंजीकरण सफलतापूर्वक हटाया गया।",
      });
    } catch (error) {
      setMessage({
        type: "danger",
        text: error.message || "प्रशिक्षण पंजीकरण हटाया नहीं जा सका।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSelected = (id) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    );
  };

  const handleToggleAll = () => {
    const selectableIds = records
      .map(getRecordId)
      .filter((id) => id !== null && id !== undefined);
    setSelectedIds((current) =>
      selectableIds.length > 0 &&
      selectableIds.every((id) => current.includes(id))
        ? current.filter((id) => !selectableIds.includes(id))
        : [...new Set([...current, ...selectableIds])],
    );
  };

  const handleDeleteSelected = async () => {
    const ids = selectedIds.filter((id) =>
      records.some((record) => getRecordId(record) === id),
    );
    if (!ids.length) return;
    if (!window.confirm(`${ids.length} चयनित पंजीकरण हटाएं?`)) return;

    setSubmitting(true);
    setMessage({ type: "", text: "" });
    try {
      const response = await fetch(API_URL, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = await readResponse(response);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "चयनित प्रशिक्षण पंजीकरण हटाए नहीं जा सके।"),
        );
      }

      setRecords((current) =>
        current.filter((record) => !ids.includes(getRecordId(record))),
      );
      setSelectedIds([]);
      setMessage({
        type: "success",
        text: "चयनित प्रशिक्षण पंजीकरण सफलतापूर्वक हटाए गए।",
      });
    } catch (error) {
      setMessage({
        type: "danger",
        text: error.message || "चयनित प्रशिक्षण पंजीकरण हटाए नहीं जा सके।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const downloadExcelTemplate = () => {
    const worksheet = XLSX.utils.aoa_to_sheet([
      EXCEL_FIELDS,
      [
        "Fish Farming Training",
        "December",
        "अखोरी",
        "9876543210",
        "Doiwala, Dehradun, Uttarakhand",
        "Demo Farmer",
      ],
    ]);
    worksheet["!cols"] = EXCEL_FIELDS.map((field) => ({
      wch: Math.max(field.length + 4, 18),
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Training");
    XLSX.writeFile(workbook, "Training_Registration_Template.xlsx");
  };

  const getReportRows = () =>
    records.map((record, index) => ({
      "क्र.सं.": index + 1,
      विषय: record.subject ?? "",
      माह: record.month ?? "",
      "केंद्र का नाम": record.centre_name ?? "",
      "मोबाइल नंबर": record.mobile_number ?? "",
      "किसान का नाम": record.farmer_name ?? "",
      पता: record.address ?? "",
    }));

  const downloadExcelReport = () => {
    if (!records.length) return;

    try {
      const worksheet = XLSX.utils.json_to_sheet(getReportRows());
      worksheet["!cols"] = [
        { wch: 8 },
        { wch: 28 },
        { wch: 16 },
        { wch: 22 },
        { wch: 16 },
        { wch: 24 },
        { wch: 40 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Training Registrations");
      XLSX.writeFile(
        workbook,
        `Training_Registrations_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
    } catch (error) {
      console.error("downloadTrainingExcelReport:", error);
      setMessage({
        type: "danger",
        text: "Excel रिपोर्ट डाउनलोड नहीं हो सकी।",
      });
    }
  };

  const downloadPdfReport = async () => {
    if (!records.length) return;

    setExportingPdf(true);
    setMessage({ type: "", text: "" });
    const wrapper = document.createElement("div");
    wrapper.style.cssText =
      "background:#fff;color:#222;padding:16px;width:1100px;font-family:Poppins,sans-serif;";

    const title = document.createElement("h2");
    title.textContent = "प्रशिक्षण पंजीकरण सूची";
    title.style.cssText = "text-align:center;margin:0 0 8px;font-size:20px;";
    wrapper.appendChild(title);

    const generatedAt = document.createElement("p");
    generatedAt.textContent = `रिपोर्ट दिनांक: ${new Date().toLocaleDateString("hi-IN")}`;
    generatedAt.style.cssText =
      "text-align:right;margin:0 0 12px;font-size:11px;";
    wrapper.appendChild(generatedAt);

    const table = document.createElement("table");
    table.style.cssText =
      "width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed;";
    const headers = [
      "क्र.सं.",
      "विषय",
      "माह",
      "केंद्र का नाम",
      "मोबाइल नंबर",
      "किसान का नाम",
      "पता",
    ];
    const tableHead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headers.forEach((text) => {
      const cell = document.createElement("th");
      cell.textContent = text;
      cell.style.cssText =
        "border:1px solid #777;padding:6px;background:#e8eef5;color:#000;text-align:center;";
      cell.style.setProperty("color", "#000", "important");
      headerRow.appendChild(cell);
    });
    tableHead.appendChild(headerRow);
    table.appendChild(tableHead);

    const tableBody = document.createElement("tbody");
    getReportRows().forEach((row) => {
      const tableRow = document.createElement("tr");
      headers.forEach((header) => {
        const cell = document.createElement("td");
        cell.textContent = String(row[header] ?? "");
        cell.style.cssText =
          "border:1px solid #999;padding:5px;vertical-align:top;word-break:break-word;";
        tableRow.appendChild(cell);
      });
      tableBody.appendChild(tableRow);
    });
    table.appendChild(tableBody);
    wrapper.appendChild(table);
    document.body.appendChild(wrapper);

    try {
      await html2pdf()
        .set({
          margin: 8,
          filename: `Training_Registrations_${new Date().toISOString().slice(0, 10)}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#fff" },
          jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
          pagebreak: { mode: ["css", "legacy"] },
        })
        .from(wrapper)
        .save();
    } catch (error) {
      console.error("downloadTrainingPdfReport:", error);
      setMessage({
        type: "danger",
        text: "PDF रिपोर्ट डाउनलोड नहीं हो सकी।",
      });
    } finally {
      if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
      setExportingPdf(false);
    }
  };

  const handleExcelFile = async (event) => {
    const file = event.target.files?.[0];
    setExcelRows([]);
    setExcelErrors([]);
    if (!file) return;

    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!worksheet) throw new Error("एक्सेल शीट खाली है।");

      const [headerRow, ...dataRows] = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: "",
        raw: false,
      });
      const headers = (headerRow || []).map((value) =>
        String(value).trim().toLowerCase(),
      );
      const missingHeaders = EXCEL_FIELDS.filter(
        (field) => !headers.includes(field),
      );
      if (missingHeaders.length) {
        throw new Error(
          `टेम्पलेट के कॉलम सही नहीं हैं। आवश्यक कॉलम: ${EXCEL_FIELDS.join(", ")}`,
        );
      }

      const centersByName = new Map(
        centers.map((center) => [center.trim(), center]),
      );
      const validMonths = new Map(
        MONTHS.map(([month]) => [month.toLowerCase(), month]),
      );
      const errors = [];
      const parsedRows = [];

      dataRows.forEach((row, index) => {
        const rowNumber = index + 2;
        const values = Object.fromEntries(
          EXCEL_FIELDS.map((field) => {
            const columnIndex = headers.indexOf(field);
            return [field, String(row[columnIndex] ?? "").trim()];
          }),
        );
        if (EXCEL_FIELDS.every((field) => !values[field])) return;

        const missing = EXCEL_FIELDS.filter((field) => !values[field]);
        if (missing.length) {
          errors.push(
            `पंक्ति ${rowNumber}: ${missing
              .map((field) => FIELD_LABELS[field])
              .join(", ")} आवश्यक है।`,
          );
          return;
        }

        const normalizedMonth = validMonths.get(values.month.toLowerCase());
        if (!normalizedMonth) {
          errors.push(
            `पंक्ति ${rowNumber}: माह मान्य नहीं है। English month name दर्ज करें।`,
          );
          return;
        }

        const centerName = centersByName.get(values.centre_name);
        if (!centerName) {
          errors.push(
            `पंक्ति ${rowNumber}: केंद्र "${values.centre_name}" उपलब्ध केंद्रों से मेल नहीं खाता।`,
          );
          return;
        }

        if (!/^[6-9]\d{9}$/.test(values.mobile_number)) {
          errors.push(
            `पंक्ति ${rowNumber}: मोबाइल नंबर 10 अंकों का वैध नंबर होना चाहिए।`,
          );
          return;
        }

        parsedRows.push({
          ...values,
          month: normalizedMonth,
          centre_name: centerName,
        });
      });

      if (!parsedRows.length && !errors.length) {
        errors.push("एक्सेल फाइल में कोई डेटा पंक्ति नहीं मिली।");
      }
      setExcelRows(parsedRows);
      setExcelErrors(errors);
    } catch (error) {
      setExcelRows([]);
      setExcelErrors([error.message || "एक्सेल फाइल पढ़ने में त्रुटि हुई।"]);
    } finally {
      event.target.value = "";
    }
  };

  const handleExcelUpload = async () => {
    if (!excelRows.length || excelErrors.length) return;
    setUploadingExcel(true);
    setMessage({ type: "", text: "" });
    const failures = [];

    for (const [index, row] of excelRows.entries()) {
      try {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(row),
        });
        const data = await readResponse(response);
        if (!response.ok) {
          throw new Error(
            getErrorMessage(data, "पंजीकरण सहेजा नहीं जा सका।"),
          );
        }
      } catch (error) {
        failures.push(`पंक्ति ${index + 2}: ${error.message}`);
      }
    }

    const uploadedCount = excelRows.length - failures.length;
    setExcelRows([]);
    setExcelErrors([]);
    setUploadingExcel(false);
    const recordsLoaded = await loadRecords();
    setActiveTab("saved");
    if (failures.length) {
      setMessage({
        type: "warning",
        text: `${uploadedCount} पंक्तियां अपलोड हुईं। त्रुटियां: ${failures.join(" ")}`,
      });
    } else if (recordsLoaded) {
      setMessage({
        type: "success",
        text: `${uploadedCount} प्रशिक्षण पंजीकरण सफलतापूर्वक अपलोड हुए।`,
      });
    } else {
      setMessage({
        type: "warning",
        text: `${uploadedCount} पंक्तियां अपलोड हुईं, लेकिन सूची रीफ्रेश नहीं हो सकी।`,
      });
    }
  };

  return (
    <Container fluid className="py-4 regi-container">
      {message.text && (
        <Alert
          variant={message.type}
          dismissible
          style={{ whiteSpace: "pre-line" }}
          onClose={() => setMessage({ type: "", text: "" })}
        >
          {message.text}
        </Alert>
      )}

      <div className="d-flex flex-column flex-xl-row gap-3 justify-content-between align-items-xl-center p-3 mb-3 bg-white border rounded shadow-sm">
          <h5 className="mb-0" style={{ fontSize: "18px" }}>
            प्रशिक्षण पंजीकरण सूची
          </h5>
          <div className="d-flex flex-wrap gap-2">
            <Button
              style={BUTTON_STYLE}
              variant="outline-success"
              onClick={downloadExcelTemplate}
              disabled={uploadingExcel}
            >
              <FaFileExcel className="me-2" />
              Excel टेम्पलेट डाउनलोड
            </Button>
            <Button
              style={BUTTON_STYLE}
              variant="outline-success"
              onClick={downloadExcelReport}
              disabled={loading || records.length === 0 || uploadingExcel}
            >
              <FaFileExcel className="me-2" />
              Excel रिपोर्ट डाउनलोड
            </Button>
            <Button
              style={BUTTON_STYLE}
              variant="outline-danger"
              onClick={downloadPdfReport}
              disabled={loading || records.length === 0 || exportingPdf}
            >
              {exportingPdf ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  PDF बन रही है...
                </>
              ) : (
                <>
                  <FaFilePdf className="me-2" />
                  PDF रिपोर्ट डाउनलोड
                </>
              )}
            </Button>
            <Form.Control
              type="file"
              accept=".xlsx,.xls"
              onChange={handleExcelFile}
              disabled={uploadingExcel || loadingCenters}
              aria-label="प्रशिक्षण Excel फाइल अपलोड करें"
              style={{ maxWidth: "250px" }}
            />
            <Button
              style={BUTTON_STYLE}
              variant="success"
              onClick={handleExcelUpload}
              disabled={
                uploadingExcel || !excelRows.length || excelErrors.length > 0
              }
            >
              {uploadingExcel ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  अपलोड हो रहा है...
                </>
              ) : (
                <>
                  <FaFileExcel className="me-2" />
                  {excelRows.length
                    ? `${excelRows.length} पंक्तियां अपलोड करें`
                    : "Excel अपलोड"}
                </>
              )}
            </Button>
            <Button
              style={BUTTON_STYLE}
              variant="primary"
              onClick={openNewRegistrationTab}
            >
              <FaPlus className="me-2" />
              नया पंजीकरण
            </Button>
          </div>
      </div>
      <Card className="shadow-sm">
        {(excelErrors.length > 0 || excelRows.length > 0) && (
          <Card.Body className="pb-0">
            {excelErrors.length > 0 ? (
              <Alert variant="danger" className="mb-0">
                <strong>Excel जांच में त्रुटियां:</strong>
                <ul className="mb-0 mt-2">
                  {excelErrors.map((error, index) => (
                    <li key={`${index}-${error}`}>{error}</li>
                  ))}
                </ul>
              </Alert>
            ) : (
              <Alert variant="success" className="mb-0">
                {excelRows.length} पंक्तियां जांच में सफल। अपलोड करने के लिए
                बटन दबाएं।
              </Alert>
            )}
          </Card.Body>
        )}
        <Card.Body>
      <Tabs
        activeKey={activeTab}
        onSelect={(tab) => {
          if (tab) setActiveTab(tab);
        }}
        className="mb-3"
      >
        <Tab
          eventKey="new"
          title={editingId !== null ? "पंजीकरण संपादित करें" : "नया पंजीकरण"}
        >
          <Card className="shadow-sm">
            <Card.Header>
              <h5 className="mb-0">
                {editingId !== null
                  ? "प्रशिक्षण पंजीकरण संपादित करें"
                  : "नया प्रशिक्षण पंजीकरण"}
              </h5>
            </Card.Header>
            <Card.Body>
          <Form
            id="training-registration-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <Row className="g-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label>
                    विषय <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    placeholder="प्रशिक्षण का विषय"
                    isInvalid={Boolean(fieldErrors.subject)}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.subject}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>
                    माह <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    name="month"
                    value={formData.month}
                    onChange={handleChange}
                    isInvalid={Boolean(fieldErrors.month)}
                    required
                  >
                    <option value="">माह चुनें</option>
                    {MONTHS.map((month) => (
                      <option key={month[0]} value={month[0]}>
                        {month[1]}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.month}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>
                    केंद्र का नाम <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    name="centre_name"
                    value={formData.centre_name}
                    onChange={handleChange}
                    disabled={loadingCenters}
                    isInvalid={Boolean(fieldErrors.centre_name)}
                    required
                  >
                    <option value="">-- केंद्र चुनें --</option>
                    {centers.map((center) => (
                      <option key={center} value={center}>
                        {center}
                      </option>
                    ))}
                  </Form.Select>
                  {loadingCenters && (
                    <Form.Text className="text-muted">
                      केंद्र लोड हो रहे हैं...
                    </Form.Text>
                  )}
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.centre_name}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>
                    मोबाइल नंबर <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    name="mobile_number"
                    value={formData.mobile_number}
                    onChange={handleChange}
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[6-9][0-9]{9}"
                    placeholder="10 अंकों का मोबाइल नंबर"
                    isInvalid={Boolean(fieldErrors.mobile_number)}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.mobile_number}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>
                    किसान का नाम <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    name="farmer_name"
                    value={formData.farmer_name}
                    onChange={handleChange}
                    placeholder="किसान का नाम"
                    isInvalid={Boolean(fieldErrors.farmer_name)}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.farmer_name}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>
                    पता <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="पूरा पता"
                    isInvalid={Boolean(fieldErrors.address)}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {fieldErrors.address}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>
            <div className="d-flex justify-content-end gap-2 mt-4">
              <Button
                style={BUTTON_STYLE}
                type="button"
                variant="secondary"
                onClick={() => {
                  resetForm();
                  setMessage({ type: "", text: "" });
                  setActiveTab("saved");
                }}
                disabled={submitting}
              >
                <FaTimes className="me-2" />
                रद्द करें
              </Button>
              <Button
                style={BUTTON_STYLE}
                type="submit"
                variant="primary"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    सहेज रहे हैं...
                  </>
                ) : (
                  <>
                    <FaSave className="me-2" />
                    {editingId !== null ? "अपडेट करें" : "सहेजें"}
                  </>
                )}
              </Button>
            </div>
          </Form>
            </Card.Body>
          </Card>
        </Tab>
        <Tab
          eventKey="saved"
          title={`सेव किए गए पंजीकरण (${records.length})`}
        >
      <Card className="shadow-sm">
        <Card.Body className="p-0">
          <div className="table-responsive">
            <div className="d-flex justify-content-between align-items-center p-3">
              <Form.Check
                type="checkbox"
                label="सभी चुनें"
                checked={
                  records.length > 0 &&
                  records.every((record) =>
                    selectedIds.includes(getRecordId(record)),
                  )
                }
                onChange={handleToggleAll}
                disabled={loading || records.length === 0}
              />
              <Button
                style={BUTTON_STYLE}
                size="sm"
                variant="danger"
                onClick={handleDeleteSelected}
                disabled={!selectedIds.length || submitting}
              >
                <FaTrash className="me-2" />
                चयनित हटाएं ({selectedIds.length})
              </Button>
            </div>
            <Table striped bordered hover className="mb-0 align-middle ">
              <thead className="table-regi">
                <tr>
                  <th>
                    <span className="visually-hidden">चुनें</span>
                  </th>
                  <th>क्र.सं.</th>
                  <th>विषय</th>
                  <th>माह</th>
                  <th>केंद्र का नाम</th>
                  <th>मोबाइल नंबर</th>
                  <th>किसान का नाम</th>
                  <th>पता</th>
                  <th>कार्य</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} className="text-center py-4">
                      <Spinner animation="border" size="sm" className="me-2" />
                      डेटा लोड हो रहा है...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-4">
                      कोई प्रशिक्षण पंजीकरण उपलब्ध नहीं है।
                    </td>
                  </tr>
                ) : (
                  records.map((record, index) => (
                    <tr key={getRecordId(record) ?? index}>
                      <td>
                        {getRecordId(record) !== null &&
                          getRecordId(record) !== undefined && (
                            <Form.Check
                              type="checkbox"
                              aria-label={`${record.farmer_name || "पंजीकरण"} चुनें`}
                              checked={selectedIds.includes(getRecordId(record))}
                              onChange={() =>
                                handleToggleSelected(getRecordId(record))
                              }
                              disabled={submitting}
                            />
                          )}
                      </td>
                      <td>{index + 1}</td>
                      <td>{record.subject}</td>
                      <td>{record.month}</td>
                      <td>{record.centre_name}</td>
                      <td>{record.mobile_number}</td>
                      <td>{record.farmer_name}</td>
                      <td>{record.address}</td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button
                            style={BUTTON_STYLE}
                            size="sm"
                            variant="outline-primary"
                            onClick={() => handleEdit(record)}
                            disabled={submitting}
                          >
                            <FaEdit className="me-1" />
                            संपादित करें
                          </Button>
                          <Button
                            style={BUTTON_STYLE}
                            size="sm"
                            variant="outline-danger"
                            onClick={() => handleDelete(record)}
                            disabled={submitting}
                          >
                            <FaTrash className="me-1" />
                            हटाएं
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        </Card.Body>
      </Card>
        </Tab>
      </Tabs>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default CenterTrainingRegistration;
