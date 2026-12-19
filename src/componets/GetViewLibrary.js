import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  FaFileAlt,
  FaFilePdf,
  FaFileImage,
  FaFileWord,
  FaFileExcel,
  FaDownload,
  FaExternalLinkAlt,
  FaSearch,
  FaTimes,
  FaEdit,
  FaTrash,
  FaPlus,
  FaUpload,
  FaLink,
  FaClipboardList,
  FaFolder,
  FaArrowLeft,
} from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import "./GetViewLibrary.css";

const LIBRARY_API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/library";
const LIBRARY_CATEGORIES_API_URL = `${LIBRARY_API_URL}/categories`;
const DETAILS_API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/center-link-details-bycenter";
const MEDIA_BASE_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/media";

const getToken = () =>
  localStorage.getItem("access_token") || localStorage.getItem("token");
const getHeaders = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getCenterNameFromUser = (user) => {
  if (!user) return "";

  if (user.username !== null && user.username !== undefined) {
    const username = String(user.username).trim();
    if (username !== "") {
      return username;
    }
  }

  const values = [
    user.center_name,
    user.centerName,
    user.centre_name,
    user.centreName,
    typeof user.center === "string" ? user.center : user.center?.name,
    user.center?.center_name,
    user.center?.centerName,
    typeof user.centre === "string" ? user.centre : user.centre?.name,
    user.centre?.center_name,
    user.centre?.centerName,
    user.profile?.center_name,
    user.profile?.centerName,
    user.profile?.centre_name,
    user.profile?.centreName,
    typeof user.profile?.center === "string"
      ? user.profile.center
      : user.profile?.center?.name,
    typeof user.profile?.centre === "string"
      ? user.profile.centre
      : user.profile?.centre?.name,
    user.data?.center_name,
    user.data?.centerName,
    user.data?.centre_name,
    user.data?.centreName,
    typeof user.data?.center === "string"
      ? user.data.center
      : user.data?.center?.name,
    typeof user.data?.centre === "string"
      ? user.data.centre
      : user.data?.centre?.name,
  ];

  const found = values.find(
    (value) =>
      value !== null && value !== undefined && String(value).trim() !== "",
  );

  return found ? String(found).trim() : "";
};

const getArray = (response) => {
  const d = response?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.results)) return d.results;
  if (Array.isArray(d?.data?.results)) return d.data.results;
  return [];
};

const toBoolean = (value) => {
  if (value === true || value === 1 || value === "1") return true;
  if (typeof value === "string") return value.toLowerCase() === "true";
  return Boolean(value);
};

const getCategoryId = (category) => {
  if (category === null || category === undefined) return null;
  if (typeof category === "object") {
    return category.id ?? category.category_id ?? category.pk ?? null;
  }
  return category;
};

const getDocumentCategoryId = (document) => {
  return (
    getCategoryId(document?.category) ??
    document?.category_id ??
    document?.categoryId ??
    null
  );
};

const getError = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.response?.data?.error ||
  fallback;

const getFileUrl = (file) => {
  if (!file) return null;
  const value = String(file).trim();
  return /^https?:\/\//i.test(value)
    ? value
    : `${MEDIA_BASE_URL}/${value
        .replace(/^\/+/, "")
        .replace(/^media\//i, "")}`;
};

const formatDate = (date) => {
  if (!date) return "-";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getFileIcon = (file) => {
  if (!file) return <FaFileAlt />;
  const ext = String(file).split("?")[0].split(".").pop().toLowerCase();
  if (ext === "pdf") return <FaFilePdf />;
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext))
    return <FaFileImage />;
  if (["doc", "docx"].includes(ext)) return <FaFileWord />;
  if (["xls", "xlsx", "csv"].includes(ext)) return <FaFileExcel />;
  return <FaFileAlt />;
};

const GetViewLibrary = () => {
  const { user } = useAuth();
  const centerName = useMemo(() => getCenterNameFromUser(user), [user]);

  const [activeTab, setActiveTab] = useState("documents");

  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState("");
  const [documentSearch, setDocumentSearch] = useState("");

  const [centerLinks, setCenterLinks] = useState([]);
  const [details, setDetails] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState("");
  const [requestSearch, setRequestSearch] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingDetail, setEditingDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    center_link: "",
    center_name: "",
    remark: "",
    multi_file: [],
  });

  const fetchCategories = async () => {
    setCategoriesLoading(true);
    setDocumentsError("");

    try {
      const response = await axios.get(`${LIBRARY_CATEGORIES_API_URL}/`, {
        headers: getHeaders(),
      });

      const categoryList = getArray(response);

      const activeCategories = categoryList.filter((category) =>
        toBoolean(category?.is_active),
      );

      setCategories(activeCategories);
    } catch (error) {
      console.error("Category fetch error:", error);
      setCategories([]);
      setDocumentsError(getError(error, "Failed to fetch library categories"));
    } finally {
      setCategoriesLoading(false);
    }
  };

  const fetchDocuments = async (categoryId) => {
    const id = getCategoryId(categoryId);

    if (id === null || id === undefined || id === "") {
      setDocuments([]);
      return;
    }

    setDocumentsLoading(true);
    setDocumentsError("");

    try {
      const requests = [
        axios.get(
          `${LIBRARY_API_URL}/documents/?category=${encodeURIComponent(id)}`,
          { headers: getHeaders() },
        ),
        axios.get(
          `${LIBRARY_API_URL}/documents/?category=${encodeURIComponent(id)}&is_active=true`,
          { headers: getHeaders() },
        ),
        axios.get(
          `${LIBRARY_API_URL}/documents/?category=${encodeURIComponent(id)}&is_active=false`,
          { headers: getHeaders() },
        ),
      ];

      const results = await Promise.allSettled(requests);
      const documentMap = new Map();

      results.forEach((result) => {
        if (result.status !== "fulfilled") return;

        const list = getArray(result.value);

        list.forEach((doc) => {
          if (!doc || doc.id === undefined || doc.id === null) return;

          const normalizedDocument = {
            ...doc,
            is_active: toBoolean(doc.is_active),
            category_id: getDocumentCategoryId(doc) ?? id,
            file_url: getFileUrl(doc.file_url || doc.file),
          };

          documentMap.set(String(doc.id), normalizedDocument);
        });
      });

      const categoryDocuments = Array.from(documentMap.values()).filter(
        (doc) => {
          const docCategoryId = getDocumentCategoryId(doc);
          return docCategoryId === null || String(docCategoryId) === String(id);
        },
      );

      setDocuments(categoryDocuments);
    } catch (error) {
      console.error("Document fetch error:", error);
      setDocuments([]);
      setDocumentsError(
        getError(error, "Failed to fetch documents for this category"),
      );
    } finally {
      setDocumentsLoading(false);
    }
  };

  const handleOpenCategory = (category) => {
    const categoryId = getCategoryId(category);

    if (categoryId === null || categoryId === undefined || categoryId === "") {
      alert("Invalid category selected.");
      return;
    }

    setSelectedCategory(category);
    setDocuments([]);
    setDocumentSearch("");
    fetchDocuments(categoryId);
  };

  const handleBackToCategories = () => {
    setSelectedCategory(null);
    setDocuments([]);
    setDocumentSearch("");
    setDocumentsError("");
  };

  const fetchRequests = async () => {
    if (!centerName) {
      setCenterLinks([]);
      setDetails([]);
      setRequestsError(
        "Logged-in center name is not available in AuthContext.",
      );
      return;
    }

    setRequestsLoading(true);
    setRequestsError("");

    try {
      const detailResponse = await axios.get(
        `${DETAILS_API_URL}/?center_name=${encodeURIComponent(centerName)}`,
        {
          headers: getHeaders(),
        },
      );

      console.log("CENTER-LINK-DETAILS API:", detailResponse.data);

      const requestList = Array.isArray(detailResponse?.data?.center_link)
        ? detailResponse.data.center_link
        : [];
      const detailList = Array.isArray(detailResponse?.data?.details)
        ? detailResponse.data.details
        : [];

      setCenterLinks(requestList);
      setDetails(detailList);
    } catch (error) {
      console.error("Center-link-details API error:", error);
      setCenterLinks([]);
      setDetails([]);
      setRequestsError(
        getError(error, "Unable to fetch center requests and responses."),
      );
    } finally {
      setRequestsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (activeTab === "requests") fetchRequests();
  }, [activeTab, centerName]);

  const openAdd = (request) => {
    if (!request?.id) {
      alert("Admin request ID is not available.");
      return;
    }
    setEditingDetail(null);
    setForm({
      center_link: String(request.id),
      center_name: centerName,
      remark: "",
      multi_file: [],
    });
    setShowModal(true);
  };

  const openEdit = (detail) => {
    if (!detail?.id) return;
    const linkId =
      typeof detail.center_link === "object"
        ? detail.center_link?.id
        : detail.center_link;
    setEditingDetail(detail);
    setForm({
      center_link: linkId ? String(linkId) : "",
      center_name: centerName,
      remark: detail?.remark || "",
      multi_file: [],
    });
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditingDetail(null);
    setForm({
      center_link: "",
      center_name: centerName || "",
      remark: "",
      multi_file: [],
    });
  };

  // Add newly selected files to the current selection instead of replacing it.
  // This lets the user choose images in several rounds (e.g. 4 now + 6 later).
  const changeForm = (e) => {
    const { name, value, files } = e.target;

    if (name === "multi_file") {
      const incomingFiles = Array.from(files || []);
      const imageFiles = incomingFiles.filter((file) =>
        file.type.startsWith("image/"),
      );
      if (imageFiles.length !== incomingFiles.length) {
        alert("Please select image files only.");
      }
      setForm((prev) => {
        const existingKeys = new Set(
          prev.multi_file.map(
            (file) => `${file.name}-${file.size}-${file.lastModified}`,
          ),
        );
        const additions = imageFiles.filter(
          (file) =>
            !existingKeys.has(
              `${file.name}-${file.size}-${file.lastModified}`,
            ),
        );
        return { ...prev, multi_file: [...prev.multi_file, ...additions] };
      });
      // Allow selecting the same file again after removing it.
      e.target.value = "";
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const removeSelectedFile = (fileIndex) => {
    setForm((prev) => ({
      ...prev,
      multi_file: prev.multi_file.filter((_, index) => index !== fileIndex),
    }));
  };

  const saveRequirement = async (e) => {
    e.preventDefault();

    if (!centerName) {
      alert("Center name is not available.");
      return;
    }
    if (!form.center_link) {
      alert("Admin request ID is required.");
      return;
    }
    if (!editingDetail?.id && form.multi_file.length === 0) {
      alert("Please select at least one image.");
      return;
    }

    setSaving(true);
    try {
      const data = new FormData();
      data.append("center_link", String(form.center_link));
      data.append("center_name", centerName);
      data.append("remark", form.remark || "");
      form.multi_file.forEach((file) => data.append("multi_file", file));

      const response = editingDetail?.id
        ? await axios.put(`${DETAILS_API_URL}/${editingDetail.id}/`, data, {
            headers: { ...getHeaders(), "Content-Type": "multipart/form-data" },
          })
        : await axios.post(`${DETAILS_API_URL}/`, data, {
            headers: { ...getHeaders(), "Content-Type": "multipart/form-data" },
          });

      if (response.status < 200 || response.status >= 300) {
        throw new Error(
          response?.data?.message || "Unable to save requirement.",
        );
      }

      alert(
        editingDetail
          ? "Requirement updated successfully."
          : "Requirement submitted successfully.",
      );
      closeModal();
      await fetchRequests();
    } catch (error) {
      console.error(error);
      alert(getError(error, "Unable to save requirement."));
    } finally {
      setSaving(false);
    }
  };

  const deleteRequirement = async (detail) => {
    if (!detail?.id) return;
    if (
      !window.confirm(
        "Are you sure you want to delete this submitted requirement?",
      )
    )
      return;

    try {
      await axios.delete(`${DETAILS_API_URL}/${detail.id}/`, {
        headers: getHeaders(),
      });
      alert("Requirement deleted successfully.");
      await fetchRequests();
    } catch (error) {
      console.error(error);
      alert(getError(error, "Unable to delete requirement."));
    }
  };

  const filteredCategories = categories.filter((category) => {
    const q = documentSearch.trim().toLowerCase();
    if (!q) return true;

    return (
      String(category?.name || "")
        .toLowerCase()
        .includes(q) ||
      String(category?.description || "")
        .toLowerCase()
        .includes(q)
    );
  });

  const filteredDocuments = documents.filter((doc) =>
    String(doc?.title || "")
      .toLowerCase()
      .includes(documentSearch.toLowerCase()),
  );

  const filteredRequests = centerLinks.filter((request) => {
    const q = requestSearch.toLowerCase();
    const names = Array.isArray(request?.center_names)
      ? request.center_names.join(" ")
      : String(request?.center_names || "");
    return (
      String(request?.description || "")
        .toLowerCase()
        .includes(q) ||
      String(request?.link || "")
        .toLowerCase()
        .includes(q) ||
      names.toLowerCase().includes(q)
    );
  });

  const getDetailsForRequest = (requestId) =>
    details.filter((detail) => {
      const id =
        typeof detail?.center_link === "object"
          ? detail.center_link?.id
          : detail?.center_link;
      return String(id) === String(requestId);
    });

  return (
    <div className="gvl-container">
      <div className="gvl-header">
        <div>
          <h1>
            {activeTab === "documents" ? "Library Documents" : "Admin Requests"}
          </h1>
          <p>
            {activeTab === "documents"
              ? "View and access all uploaded documents"
              : centerName
                ? `Requests sent by Admin for ${centerName}`
                : "Requests sent by Admin"}
          </p>
        </div>
        {activeTab === "requests" && centerName && (
          <div className="gvl-center-badge">
            <span>Center</span>
            <strong>{centerName}</strong>
          </div>
        )}
      </div>

      <div className="gvl-tabs">
        <button
          className={`gvl-tab ${activeTab === "documents" ? "active" : ""}`}
          onClick={() => setActiveTab("documents")}
        >
          <FaFileAlt /> Library Documents
        </button>
        <button
          className={`gvl-tab ${activeTab === "requests" ? "active" : ""}`}
          onClick={() => setActiveTab("requests")}
        >
          <FaClipboardList /> Admin Requests
        </button>
      </div>

      {activeTab === "documents" && (
        <>
          <div className="gvl-search-wrapper">
            <FaSearch />
            <input
              placeholder={
                selectedCategory
                  ? "Search documents by title..."
                  : "Search library categories..."
              }
              value={documentSearch}
              onChange={(e) => setDocumentSearch(e.target.value)}
            />
          </div>

          {documentsError && <div className="gvl-error">{documentsError}</div>}

          {!selectedCategory && (
            <>
              {categoriesLoading ? (
                <div className="gvl-loading">Loading categories...</div>
              ) : filteredCategories.length === 0 ? (
                <div className="gvl-empty">
                  <FaFolder />
                  <h3>No Categories Found</h3>
                  <p>No active library categories are available.</p>
                </div>
              ) : (
                <div className="gvl-category-grid">
                  {filteredCategories.map((category) => (
                    <button
                      type="button"
                      className="gvl-category-card"
                      key={category.id}
                      onClick={() => handleOpenCategory(category)}
                    >
                      <div className="gvl-category-icon">
                        <FaFolder />
                      </div>

                      <div className="gvl-category-content">
                        <h3>{category?.name || "Untitled Category"}</h3>
                        <p>
                          {category?.description || "No description available"}
                        </p>
                      </div>

                      <div className="gvl-category-footer">
                        <span>
                          {category?.document_count || 0}{" "}
                          {Number(category?.document_count) === 1
                            ? "Document"
                            : "Documents"}
                        </span>
                        <span>{formatDate(category?.created_at)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {selectedCategory && (
            <>
              <div className="gvl-category-toolbar">
                <button
                  type="button"
                  className="gvl-back-btn"
                  onClick={handleBackToCategories}
                >
                  <FaArrowLeft />
                  Back to Categories
                </button>

                <div className="gvl-selected-category">
                  <FaFolder />
                  <div>
                    <span>Category</span>
                    <strong>
                      {selectedCategory?.name || "Selected Category"}
                    </strong>
                  </div>
                </div>
              </div>

              {documentsLoading ? (
                <div className="gvl-loading">Loading documents...</div>
              ) : filteredDocuments.length === 0 ? (
                <div className="gvl-empty">
                  <FaFileAlt />
                  <h3>No Documents Found</h3>
                  <p>No documents are available in this category.</p>
                </div>
              ) : (
                <div className="gvl-document-list">
                  {filteredDocuments.map((doc, index) => {
                    const raw = doc?.file || doc?.file_url || "";
                    const url = getFileUrl(raw);

                    return (
                      <div className="gvl-document-card" key={doc.id || index}>
                        <div className="gvl-document-icon">
                          {getFileIcon(raw)}
                        </div>

                        <div className="gvl-document-info">
                          <h3>{doc?.title || "Untitled Document"}</h3>

                          <p>
                            {doc?.description || "No description available"}
                          </p>

                          <div className="gvl-document-meta">
                            <span>
                              Uploaded by: {doc?.uploaded_by_name || "Admin"}
                            </span>
                            <span>{formatDate(doc?.created_at)}</span>
                          </div>
                        </div>

                        {url && (
                          <div className="gvl-actions">
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="gvl-action-btn view"
                              title="View"
                            >
                              <FaExternalLinkAlt />
                            </a>

                            <a
                              href={url}
                              download
                              className="gvl-action-btn download"
                              title="Download"
                            >
                              <FaDownload />
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}

      {activeTab === "requests" &&
        (!centerName ? (
          <div className="gvl-error">
            Center name could not be found in AuthContext.
          </div>
        ) : (
          <>
            <div className="gvl-search-wrapper">
              <FaSearch />
              <input
                placeholder="Search admin requests..."
                value={requestSearch}
                onChange={(e) => setRequestSearch(e.target.value)}
              />
            </div>
            {requestsError && <div className="gvl-error">{requestsError}</div>}
            {requestsLoading ? (
              <div className="gvl-loading">Loading admin requests...</div>
            ) : filteredRequests.length === 0 ? (
              <div className="gvl-empty">
                <FaClipboardList />
                <h3>No Admin Requests Found</h3>
                <p>
                  No request has been sent to <strong>{centerName}</strong>.
                </p>
              </div>
            ) : (
              <div className="gvl-request-list">
                {filteredRequests.map((request, index) => {
                  const submitted = getDetailsForRequest(request.id);
                  return (
                    <div className="gvl-request-card" key={request.id || index}>
                      <div className="gvl-request-card-header">
                        <div className="gvl-request-number">{index + 1}</div>
                        <div className="gvl-request-title">
                          <h3>Admin Request #{request.id}</h3>
                          <p>
                            {request.description ||
                              "Admin has sent a request to your center."}
                          </p>
                        </div>
                        <div
                          className={`gvl-request-status ${submitted.length > 0 ? "responded" : ""}`}
                        >
                          {submitted.length > 0 ? "Responded" : "Pending"}
                        </div>
                      </div>

                      <div className="gvl-request-body">
                        <div className="gvl-request-info-grid">
                          <div className="gvl-info-item">
                            <span>Center</span>
                            <strong>{centerName}</strong>
                          </div>
                          <div className="gvl-info-item">
                            <span>Admin Link</span>
                            {request.link ? (
                              <a
                                href={request.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="gvl-request-link"
                              >
                                <FaLink /> Open Link
                              </a>
                            ) : (
                              <strong>-</strong>
                            )}
                          </div>
                          <div className="gvl-info-item">
                            <span>Assigned Centers</span>
                            <strong>
                              {Array.isArray(request.center_names)
                                ? request.center_names.join(", ")
                                : request.center_names || "-"}
                            </strong>
                          </div>
                        </div>

                        <div className="gvl-submission-section">
                          <div className="gvl-section-heading">
                            <div>
                              <h4>Center Requirement / Response</h4>
                              <p>
                                Submit your requirement against this admin
                                request.
                              </p>
                            </div>
                            {submitted.length === 0 && (
                              <button
                                className="gvl-submit-btn"
                                onClick={() => openAdd(request)}
                              >
                                <FaPlus /> Submit Requirement
                              </button>
                            )}
                          </div>

                          {submitted.length === 0 ? (
                            <div className="gvl-no-submission">
                              No response submitted yet.
                            </div>
                          ) : (
                            <div className="gvl-submission-table-wrapper">
                              <table className="gvl-submission-table">
                                <thead>
                                  <tr>
                                    <th>S.No.</th>
                                    <th>Center Name</th>
                                    <th>Remark</th>
                                    <th>Files</th>
                                    <th>Action</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {submitted.map((detail, i) => {
                                    const files = Array.isArray(
                                      detail?.multi_file,
                                    )
                                      ? detail.multi_file
                                      : detail?.multi_file
                                        ? [detail.multi_file]
                                        : [];
                                    return (
                                      <tr key={detail.id || i}>
                                        <td>{i + 1}</td>
                                        <td>
                                          <strong>
                                            {detail?.center_name || centerName}
                                          </strong>
                                        </td>
                                        <td>
                                          {detail?.remark ? (
                                            detail.remark
                                          ) : (
                                            <span className="gvl-muted">-</span>
                                          )}
                                        </td>
                                        <td>
                                          {files.length ? (
                                            <div>
                                              {files.map((file, fileIndex) => (
                                                <a
                                                  key={`${file}-${fileIndex}`}
                                                  href={getFileUrl(file)}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="gvl-image-link"
                                                >
                                                  <FaFileImage /> File{" "}
                                                  {fileIndex + 1}
                                                </a>
                                              ))}
                                            </div>
                                          ) : (
                                            <span className="gvl-muted">
                                              No files
                                            </span>
                                          )}
                                        </td>
                                        <td>
                                          <div className="gvl-actions">
                                            <button
                                              className="gvl-action-btn edit"
                                              onClick={() => openEdit(detail)}
                                              title="Edit"
                                            >
                                              <FaEdit />
                                            </button>
                                            <button
                                              className="gvl-action-btn delete"
                                              onClick={() =>
                                                deleteRequirement(detail)
                                              }
                                              title="Delete"
                                            >
                                              <FaTrash />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ))}

      {showModal && (
        <div
          className="gvl-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="gvl-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              editingDetail ? "Edit Requirement" : "Submit Requirement"
            }
          >
            <div className="gvl-modal-header">
              <div>
                <h2>
                  {editingDetail
                    ? "Edit Center Requirement"
                    : "Submit Center Requirement"}
                </h2>
                <p>
                  {editingDetail
                    ? "Update remark or select additional images to upload."
                    : "Select multiple images and add an optional remark."}
                </p>
              </div>
              <button
                type="button"
                className="gvl-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={saveRequirement} className="gvl-form">
              <div className="gvl-form-group">
                <label>Center Name</label>
                <input
                  type="text"
                  name="center_name"
                  value={form.center_name || centerName}
                  disabled
                />
              </div>

              <div className="gvl-form-group">
                <label>Remark</label>
                <textarea
                  name="remark"
                  value={form.remark}
                  onChange={changeForm}
                  placeholder="Enter remark (optional)..."
                  disabled={saving}
                />
              </div>

              <div className="gvl-form-group">
                <label>
                  Upload Images (<code>multi_file</code>){" "}
                  {!editingDetail && <span>*</span>}
                </label>

                <div className="gvl-file-input-wrapper">
                  <FaUpload />
                  <input
                    type="file"
                    name="multi_file"
                    accept="image/*"
                    multiple
                    onChange={changeForm}
                    disabled={saving}
                  />
                </div>

                <small>
                  You can select multiple images at once or add more images in
                  rounds.
                </small>

                {form.multi_file.length > 0 && (
                  <div className="gvl-selected-file">
                    <strong>
                      {form.multi_file.length} image(s) selected:
                    </strong>
                    <ul style={{ margin: "6px 0 0", paddingLeft: "18px" }}>
                      {form.multi_file.map((file, idx) => (
                        <li
                          key={`${file.name}-${file.size}-${idx}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            marginBottom: "4px",
                          }}
                        >
                          <span>{file.name}</span>
                          <button
                            type="button"
                            className="gvl-action-btn delete"
                            onClick={() => removeSelectedFile(idx)}
                            disabled={saving}
                            title="Remove image"
                            style={{ width: "24px", height: "24px" }}
                          >
                            <FaTimes />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="gvl-modal-footer">
                <button
                  type="button"
                  className="gvl-cancel-btn"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="gvl-submit-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingDetail
                      ? "Update Requirement"
                      : "Submit Requirement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GetViewLibrary;