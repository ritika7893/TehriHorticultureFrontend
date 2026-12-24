import React, { useState, useEffect, useMemo } from "react";
import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import Table from "react-bootstrap/Table";
import "../../../assets/css/udyanghatakvivran.css";

const SCHEME_API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/scheme-name/";

const COMPONENT_API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/component-physical-financial/";

const SCHEME_COMPONENTS_API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/scheme-components/";

const SCHEME_TYPE_OPTIONS = [
  "Center Type",
  "District Type",
  "State Type",
];

const CUSTOM_OPTION_VALUE = "__CUSTOM__";

const DISABLED_INPUT_STYLE = {
  backgroundColor: "#e9ecef",
  color: "#6c757d",
  cursor: "not-allowed",
};

const INITIAL_TABLE_FILTERS = {
  schemeType: "",
  financialYear: "",
};

const INITIAL_SCHEME_FORM = {
  id: null,
  scheme_name: "",
  scheme_type: "Center Type",
  financial_year: "2026-27",
};

const INITIAL_COMPONENT_FORM = {
  id: null,
  scheme_name: "",
  scheme_type: "",
  financial_year: "2026-27",
  component: "",
  sub_component: "",
  sub_component_unit: "",
  physical: "",
  financial: "",
};

const INITIAL_CUSTOM_FLAGS = {
  component: false,
  sub_component: false,
  sub_component_unit: false,
};

function UdyanGhatakVivran() {
  // Scheme Name state
  const [schemes, setSchemes] = useState([]);
  const [schemeCatalog, setSchemeCatalog] = useState([]);
  const [selectedSchemeIds, setSelectedSchemeIds] = useState([]);
  const [schemeFormData, setSchemeFormData] = useState(INITIAL_SCHEME_FORM);
  const [showSchemeModal, setShowSchemeModal] = useState(false);
  const [schemeFilters, setSchemeFilters] = useState(INITIAL_TABLE_FILTERS);

  // Component Physical & Financial state
  const [components, setComponents] = useState([]);
  const [selectedComponentIds, setSelectedComponentIds] = useState([]);
  const [componentFormData, setComponentFormData] = useState(
    INITIAL_COMPONENT_FORM
  );
  const [customComponentFields, setCustomComponentFields] = useState(
    INITIAL_CUSTOM_FLAGS
  );
  const [showComponentModal, setShowComponentModal] = useState(false);
  const [componentFilters, setComponentFilters] = useState(
    INITIAL_TABLE_FILTERS
  );

  // Shared UI state
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // GET: Fetch schemes
  const fetchSchemes = async () => {
    const response = await fetch(SCHEME_API_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Schemes GET failed (${response.status}): ${errText}`);
    }
    const data = await response.json();
    setSchemes(Array.isArray(data) ? data : data.data || []);
  };

  // GET: Fetch component physical & financial records
  const fetchComponents = async () => {
    const response = await fetch(COMPONENT_API_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Components GET failed (${response.status}): ${errText}`);
    }
    const data = await response.json();
    setComponents(Array.isArray(data) ? data : data.data || []);
  };

  // GET: Fetch schemes with their component/sub-component hierarchy.
  const fetchSchemeCatalog = async () => {
    const response = await fetch(SCHEME_COMPONENTS_API_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(
        `Scheme components GET failed (${response.status}): ${errText}`
      );
    }
    const result = await response.json();
    if (result?.status === false) {
      throw new Error(result.message || "Unable to fetch scheme components.");
    }
    setSchemeCatalog(Array.isArray(result) ? result : result?.data || []);
  };

  const fetchAllData = async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([
        fetchSchemes(),
        fetchComponents(),
        fetchSchemeCatalog(),
      ]);
    } catch (err) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Combined list of all known scheme entries across catalog, schemes, and components
  const allSchemeRecords = useMemo(() => {
    const combined = [];
    const seen = new Set();

    const addRecord = (rec) => {
      if (!rec?.scheme_name) return;
      const key = `${rec.scheme_name}__${rec.scheme_type || ""}__${
        rec.financial_year || ""
      }`;
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(rec);
      }
    };

    schemeCatalog.forEach(addRecord);
    schemes.forEach(addRecord);
    components.forEach(addRecord);
    return combined;
  }, [schemeCatalog, schemes, components]);

  // Dropdown options are derived from the scheme-components API hierarchy.
  const filterSchemeTypeOptions = useMemo(
    () => [
      ...new Set([
        ...SCHEME_TYPE_OPTIONS,
        ...allSchemeRecords.map((item) => item.scheme_type).filter(Boolean),
      ]),
    ],
    [allSchemeRecords]
  );

  const schemeFinancialYearOptions = useMemo(
    () => [
      ...new Set([
        ...schemes.map((item) => item.financial_year).filter(Boolean),
        ...schemeCatalog.map((item) => item.financial_year).filter(Boolean),
      ]),
    ],
    [schemes, schemeCatalog]
  );

  const componentFinancialYearOptions = useMemo(
    () => [
      ...new Set(components.map((item) => item.financial_year).filter(Boolean)),
    ],
    [components]
  );

  const schemeNameOptions = useMemo(
    () => [
      ...new Set(
        allSchemeRecords.map((item) => item.scheme_name).filter(Boolean)
      ),
    ],
    [allSchemeRecords]
  );

  // Helper to find scheme metadata by name
  const findSchemeDetails = (schemeName) => {
    if (!schemeName) return null;
    return (
      schemeCatalog.find((s) => s.scheme_name === schemeName) ||
      schemes.find((s) => s.scheme_name === schemeName) ||
      components.find((c) => c.scheme_name === schemeName) ||
      null
    );
  };

  const selectedSchemeCatalog = useMemo(
    () =>
      schemeCatalog.find(
        (item) => item.scheme_name === componentFormData.scheme_name
      ) || null,
    [schemeCatalog, componentFormData.scheme_name]
  );

  const selectedSchemeComponents = Array.isArray(
    selectedSchemeCatalog?.components
  )
    ? selectedSchemeCatalog.components
    : [];

  const componentOptions = useMemo(
    () => [
      ...new Set(
        selectedSchemeComponents.map((item) => item.component).filter(Boolean)
      ),
    ],
    [selectedSchemeCatalog]
  );

  const subComponentOptions = useMemo(
    () => [
      ...new Set(
        selectedSchemeComponents
          .filter((item) => item.component === componentFormData.component)
          .map((item) => item.sub_component)
          .filter(Boolean)
      ),
    ],
    [selectedSchemeCatalog, componentFormData.component]
  );

  const subComponentUnitOptions = useMemo(
    () => [
      ...new Set(
        selectedSchemeComponents
          .filter(
            (item) =>
              item.component === componentFormData.component &&
              item.sub_component === componentFormData.sub_component
          )
          .map((item) => item.sub_component_unit)
          .filter(Boolean)
      ),
    ],
    [
      selectedSchemeCatalog,
      componentFormData.component,
      componentFormData.sub_component,
    ]
  );

  // Independent filter handlers for Scheme table
  const handleSchemeFilterChange = (e) => {
    const { name, value } = e.target;
    setSchemeFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleResetSchemeFilters = () => {
    setSchemeFilters(INITIAL_TABLE_FILTERS);
  };

  // Independent filter handlers for Component table
  const handleComponentFilterChange = (e) => {
    const { name, value } = e.target;
    setComponentFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleResetComponentFilters = () => {
    setComponentFilters(INITIAL_TABLE_FILTERS);
  };

  // Filtered Schemes (only uses schemeFilters)
  const filteredSchemes = useMemo(() => {
    return schemes.filter((scheme) => {
      if (
        schemeFilters.schemeType &&
        scheme.scheme_type !== schemeFilters.schemeType
      ) {
        return false;
      }
      if (
        schemeFilters.financialYear &&
        scheme.financial_year !== schemeFilters.financialYear
      ) {
        return false;
      }
      return true;
    });
  }, [schemes, schemeFilters]);

  // Filtered Components (only uses componentFilters)
  const filteredComponents = useMemo(() => {
    return components.filter((item) => {
      if (
        componentFilters.schemeType &&
        item.scheme_type !== componentFilters.schemeType
      ) {
        return false;
      }
      if (
        componentFilters.financialYear &&
        item.financial_year !== componentFilters.financialYear
      ) {
        return false;
      }
      return true;
    });
  }, [components, componentFilters]);

  // Totals for currently filtered component rows
  const filteredTotals = useMemo(() => {
    return filteredComponents.reduce(
      (acc, item) => ({
        physical: acc.physical + (Number(item.physical) || 0),
        financial: acc.financial + (Number(item.financial) || 0),
      }),
      { physical: 0, financial: 0 }
    );
  }, [filteredComponents]);

  const hasActiveSchemeFilters = Object.values(schemeFilters).some(
    (val) => val !== ""
  );
  const hasActiveComponentFilters = Object.values(componentFilters).some(
    (val) => val !== ""
  );

  // --- Scheme Name Modal & CRUD ---
  const handleShowAddSchemeModal = () => {
    setSchemeFormData(INITIAL_SCHEME_FORM);
    setError("");
    setShowSchemeModal(true);
  };

  const handleShowEditSchemeModal = (scheme) => {
    const matchedType = SCHEME_TYPE_OPTIONS.includes(scheme.scheme_type)
      ? scheme.scheme_type
      : "Center Type";

    setSchemeFormData({
      id: scheme.id,
      scheme_name: scheme.scheme_name || "",
      scheme_type: matchedType,
      financial_year: scheme.financial_year || "2026-27",
    });
    setError("");
    setShowSchemeModal(true);
  };

  const handleCloseSchemeModal = () => {
    setShowSchemeModal(false);
    setSchemeFormData(INITIAL_SCHEME_FORM);
  };

  const handleSchemeChange = (e) => {
    const { name, value } = e.target;
    setSchemeFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSchemeSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const isEditing = schemeFormData.id !== null;
    const basePayload = {
      scheme_name: schemeFormData.scheme_name.trim(),
      scheme_type: schemeFormData.scheme_type.trim(),
      financial_year: schemeFormData.financial_year.trim(),
    };
    const payload = isEditing
      ? { id: schemeFormData.id, ...basePayload }
      : basePayload;

    try {
      const response = await fetch(SCHEME_API_URL, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(
          `Scheme ${
            isEditing ? "PUT" : "POST"
          } failed (${response.status}): ${errText}`
        );
      }

      handleCloseSchemeModal();
      await Promise.all([fetchSchemes(), fetchSchemeCatalog()]);
    } catch (err) {
      setError(err.message || "Failed to save scheme");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSchemeSelect = (id) => {
    setSelectedSchemeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const deleteSchemesByIds = async (idsToDelete) => {
    if (!idsToDelete || idsToDelete.length === 0) return;
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(SCHEME_API_URL, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ ids: idsToDelete }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Scheme DELETE failed (${response.status}): ${errText}`);
      }

      setSelectedSchemeIds((prev) =>
        prev.filter((id) => !idsToDelete.includes(id))
      );
      await Promise.all([fetchSchemes(), fetchSchemeCatalog()]);
      window.alert("Schemes deleted successfully");
    } catch (err) {
      setError(err.message || "Failed to delete scheme(s)");
    } finally {
      setSubmitting(false);
    }
  };

  // --- Component Physical & Financial Modal & CRUD ---
  const handleShowAddComponentModal = () => {
    const defaultSchemeName = schemeNameOptions[0] || "";
    const matchedScheme = findSchemeDetails(defaultSchemeName);
    setComponentFormData({
      ...INITIAL_COMPONENT_FORM,
      scheme_name: defaultSchemeName,
      scheme_type: matchedScheme?.scheme_type || "",
      financial_year: matchedScheme?.financial_year || "",
    });
    setCustomComponentFields(INITIAL_CUSTOM_FLAGS);
    setError("");
    setShowComponentModal(true);
  };

  const handleShowEditComponentModal = (item) => {
    const schemeNameVal = item.scheme_name || "";
    const matchedScheme = findSchemeDetails(schemeNameVal);
    setComponentFormData({
      id: item.id,
      scheme_name: schemeNameVal,
      scheme_type: matchedScheme?.scheme_type || item.scheme_type || "",
      financial_year: matchedScheme?.financial_year || item.financial_year || "",
      component: item.component || "",
      sub_component: item.sub_component || "",
      sub_component_unit: item.sub_component_unit || "",
      physical: item.physical ?? "",
      financial: item.financial ?? "",
    });
    setCustomComponentFields(INITIAL_CUSTOM_FLAGS);
    setError("");
    setShowComponentModal(true);
  };

  const handleCloseComponentModal = () => {
    setShowComponentModal(false);
    setComponentFormData(INITIAL_COMPONENT_FORM);
    setCustomComponentFields(INITIAL_CUSTOM_FLAGS);
  };

  const handleComponentChange = (e) => {
    const { name, value } = e.target;
    setComponentFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Selecting Scheme Name auto-fills Scheme Type & Financial Year and resets dependent fields.
  const handleComponentSchemeNameChange = (e) => {
    const selectedSchemeName = e.target.value;
    const matchedScheme = findSchemeDetails(selectedSchemeName);
    setComponentFormData((prev) => ({
      ...prev,
      scheme_name: selectedSchemeName,
      scheme_type: matchedScheme?.scheme_type || "",
      financial_year: matchedScheme?.financial_year || "",
      component: "",
      sub_component: "",
      sub_component_unit: "",
    }));
  };

  // Keep the dropdown hierarchy: Component -> Sub Component -> Unit.
  const handleComponentDropdownChange = (fieldName, e) => {
    const value = e.target.value;
    setComponentFormData((prev) => {
      if (fieldName === "component") {
        return {
          ...prev,
          component: value,
          sub_component: "",
          sub_component_unit: "",
        };
      }
      if (fieldName === "sub_component") {
        return { ...prev, sub_component: value, sub_component_unit: "" };
      }
      return { ...prev, [fieldName]: value };
    });
  };

  const handleComponentSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const isEditing = componentFormData.id !== null;
    const basePayload = {
      scheme_name: componentFormData.scheme_name.trim(),
      scheme_type: componentFormData.scheme_type.trim(),
      financial_year: componentFormData.financial_year.trim(),
      component: componentFormData.component.trim(),
      sub_component: componentFormData.sub_component.trim(),
      sub_component_unit: componentFormData.sub_component_unit.trim(),
      physical: Number(componentFormData.physical),
      financial: Number(componentFormData.financial),
    };

    if (!basePayload.scheme_name) {
      setError("Please select a Scheme Name.");
      return;
    }
    if (!basePayload.component) {
      setError("Please select or enter a Component name.");
      return;
    }
    if (!basePayload.sub_component) {
      setError("Please select or enter a Sub Component name.");
      return;
    }
    if (!basePayload.sub_component_unit) {
      setError("Please select or enter a Sub Component Unit.");
      return;
    }

    setSubmitting(true);
    const payload = isEditing
      ? { id: componentFormData.id, ...basePayload }
      : basePayload;

    try {
      const response = await fetch(COMPONENT_API_URL, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(
          `Component ${
            isEditing ? "PUT" : "POST"
          } failed (${response.status}): ${errText}`
        );
      }

      handleCloseComponentModal();
      await fetchComponents();
    } catch (err) {
      setError(err.message || "Failed to save component record");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComponentSelect = (id) => {
    setSelectedComponentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const deleteComponentsByIds = async (idsToDelete) => {
    if (!idsToDelete || idsToDelete.length === 0) return;
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(COMPONENT_API_URL, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ ids: idsToDelete }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(
          `Component DELETE failed (${response.status}): ${errText}`
        );
      }

      setSelectedComponentIds((prev) =>
        prev.filter((id) => !idsToDelete.includes(id))
      );
      await fetchComponents();
      window.alert("Component records deleted successfully");
    } catch (err) {
      setError(err.message || "Failed to delete component record(s)");
    } finally {
      setSubmitting(false);
    }
  };

  const renderSchemeNameSelect = () => (
    <div className="ugv-form-group">
      <label className="ugv-label">Scheme Name</label>
      <select
        name="scheme_name"
        value={componentFormData.scheme_name}
        onChange={handleComponentSchemeNameChange}
        required
        disabled={schemeNameOptions.length === 0}
        className="ugv-input"
      >
        <option value="">Select Scheme</option>
        {schemeNameOptions.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );

  const renderHierarchySelect = ({
    label,
    fieldName,
    options,
    disabled = false,
  }) => (
    <div className="ugv-form-group">
      <label className="ugv-label">{label}</label>
      <select
        name={fieldName}
        value={componentFormData[fieldName] || ""}
        onChange={(e) => handleComponentDropdownChange(fieldName, e)}
        required
        disabled={disabled || options.length === 0}
        className="ugv-input"
      >
        <option value="">Select {label}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="ugv-container">
      {/* Section 1: Scheme Name */}
      <div className="ugv-header">
        <h2 className="ugv-title">सभी योजनाएँ</h2>

        <div className="ugv-actions">
          {selectedSchemeIds.length > 0 && (
            <Button
              variant="danger"
              onClick={() => deleteSchemesByIds([...selectedSchemeIds])}
              disabled={submitting}
            >
              Delete Selected ({selectedSchemeIds.length})
            </Button>
          )}

          <Button variant="primary" onClick={handleShowAddSchemeModal}>
            Add Scheme Name
          </Button>
        </div>
      </div>

      {/* Scheme Table Filter Bar (Independent) */}
      <div className="ugv-filter-bar mb-3 p-3 border rounded bg-light">
        <div className="row g-3 align-items-end">
          <div className="col-md-5">
            <label className="ugv-label">Scheme Type</label>
            <select
              name="schemeType"
              value={schemeFilters.schemeType}
              onChange={handleSchemeFilterChange}
              className="ugv-input"
            >
              <option value="">All Scheme Types</option>
              {filterSchemeTypeOptions.map((typeOpt) => (
                <option key={typeOpt} value={typeOpt}>
                  {typeOpt}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-5">
            <label className="ugv-label">Financial Year</label>
            <select
              name="financialYear"
              value={schemeFilters.financialYear}
              onChange={handleSchemeFilterChange}
              className="ugv-input"
            >
              <option value="">All Financial Years</option>
              {schemeFinancialYearOptions.map((fyOpt) => (
                <option key={fyOpt} value={fyOpt}>
                  {fyOpt}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-2">
            <Button
              variant="outline-secondary"
              className="w-100"
              onClick={handleResetSchemeFilters}
              disabled={!hasActiveSchemeFilters}
            >
              Reset
            </Button>
          </div>
        </div>
      </div>

      {error && <div className="ugv-error">{error}</div>}

      {loading ? (
        <p>Loading data...</p>
      ) : (
        <div className="ugv-table-wrapper">
          <Table striped bordered hover className="ugv-table">
            <thead>
              <tr>
                <th>Select</th>
                <th>Scheme Name</th>
                <th>Scheme Type</th>
                <th>Financial Year</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchemes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="ugv-cell-center">
                    No schemes found.
                  </td>
                </tr>
              ) : (
                filteredSchemes.map((scheme) => (
                  <tr key={scheme.id}>
                    <td className="ugv-cell-center">
                      <input
                        type="checkbox"
                        checked={selectedSchemeIds.includes(scheme.id)}
                        onChange={() => handleToggleSchemeSelect(scheme.id)}
                      />
                    </td>
                    <td>{scheme.scheme_name}</td>
                    <td>{scheme.scheme_type}</td>
                    <td>{scheme.financial_year}</td>
                    <td>
                      <div className="ugv-row-actions">
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          onClick={() => handleShowEditSchemeModal(scheme)}
                          disabled={submitting}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => deleteSchemesByIds([scheme.id])}
                          disabled={submitting}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      )}

      {/* Section 2: Component Physical & Financial */}
      <div className="ugv-section-divider">
        <div className="ugv-header">
          <div>
            <h2 className="ugv-title">Component Physical & Financial</h2>
            <small className="text-muted">
              Showing {filteredComponents.length} of {components.length} records
              | Total Physical: <strong>{filteredTotals.physical}</strong> |
              Total Financial:{" "}
              <strong>{filteredTotals.financial.toLocaleString()}</strong>
            </small>
          </div>

          <div className="ugv-actions">
            {selectedComponentIds.length > 0 && (
              <Button
                variant="danger"
                onClick={() => deleteComponentsByIds([...selectedComponentIds])}
                disabled={submitting}
              >
                Delete Selected ({selectedComponentIds.length})
              </Button>
            )}

            <Button variant="primary" onClick={handleShowAddComponentModal}>
              Add Component Detail
            </Button>
          </div>
        </div>

        {/* Component Table Filter Bar (Independent) */}
        <div className="ugv-filter-bar mb-3 p-3 border rounded bg-light">
          <div className="row g-3 align-items-end">
            <div className="col-md-5">
              <label className="ugv-label">Scheme Type</label>
              <select
                name="schemeType"
                value={componentFilters.schemeType}
                onChange={handleComponentFilterChange}
                className="ugv-input"
              >
                <option value="">All Scheme Types</option>
                {filterSchemeTypeOptions.map((typeOpt) => (
                  <option key={typeOpt} value={typeOpt}>
                    {typeOpt}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-5">
              <label className="ugv-label">Financial Year</label>
              <select
                name="financialYear"
                value={componentFilters.financialYear}
                onChange={handleComponentFilterChange}
                className="ugv-input"
              >
                <option value="">All Financial Years</option>
                {componentFinancialYearOptions.map((fyOpt) => (
                  <option key={fyOpt} value={fyOpt}>
                    {fyOpt}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-2">
              <Button
                variant="outline-secondary"
                className="w-100"
                onClick={handleResetComponentFilters}
                disabled={!hasActiveComponentFilters}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>

        {loading ? (
          <p>Loading component details...</p>
        ) : (
          <div className="ugv-table-wrapper">
            <Table striped bordered hover className="ugv-table">
              <thead>
                <tr>
                  <th>Select</th>
                  <th>Scheme Name</th>
                  <th>Scheme Type</th>
                  <th>Financial Year</th>
                  <th>Component</th>
                  <th>Sub Component</th>
                  <th>Unit</th>
                  <th>Physical</th>
                  <th>Financial</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredComponents.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="ugv-cell-center">
                      No component records found.
                    </td>
                  </tr>
                ) : (
                  filteredComponents.map((item) => (
                    <tr key={item.id}>
                      <td className="ugv-cell-center">
                        <input
                          type="checkbox"
                          checked={selectedComponentIds.includes(item.id)}
                          onChange={() => handleToggleComponentSelect(item.id)}
                        />
                      </td>
                      <td>{item.scheme_name}</td>
                      <td>{item.scheme_type}</td>
                      <td>{item.financial_year}</td>
                      <td>{item.component}</td>
                      <td>{item.sub_component}</td>
                      <td>{item.sub_component_unit}</td>
                      <td className="ugv-cell-right">{item.physical}</td>
                      <td className="ugv-cell-right">{item.financial}</td>
                      <td>
                        <div className="ugv-row-actions">
                          <Button
                            variant="outline-secondary"
                            size="sm"
                            onClick={() => handleShowEditComponentModal(item)}
                            disabled={submitting}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => deleteComponentsByIds([item.id])}
                            disabled={submitting}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </div>
        )}
      </div>

      {/* Add / Edit Scheme React Bootstrap Modal */}
      <Modal show={showSchemeModal} onHide={handleCloseSchemeModal}>
        <Modal.Header closeButton>
          <Modal.Title>
            {schemeFormData.id !== null
              ? "Edit Scheme Name"
              : "Add Scheme Name"}
          </Modal.Title>
        </Modal.Header>
        <form onSubmit={handleSchemeSubmit}>
          <Modal.Body>
            <div className="row g-3">
              <div className="col-md-6">
                <div className="ugv-form-group">
                  <label className="ugv-label">Scheme Name</label>
                  <input
                    type="text"
                    name="scheme_name"
                    value={schemeFormData.scheme_name}
                    onChange={handleSchemeChange}
                    required
                    placeholder="Pradhan Mantri Matsya Sampada Yojana"
                    className="ugv-input"
                  />
                </div>
              </div>

              <div className="col-md-6">
                <div className="ugv-form-group">
                  <label className="ugv-label">Scheme Type</label>
                  <select
                    name="scheme_type"
                    value={schemeFormData.scheme_type}
                    onChange={handleSchemeChange}
                    required
                    className="ugv-input"
                  >
                    {SCHEME_TYPE_OPTIONS.map((typeOption) => (
                      <option key={typeOption} value={typeOption}>
                        {typeOption}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="col-md-6">
                <div className="ugv-form-group-last">
                  <label className="ugv-label">Financial Year</label>
                  <input
                    type="text"
                    name="financial_year"
                    value={schemeFormData.financial_year}
                    onChange={handleSchemeChange}
                    required
                    placeholder="2026-27"
                    className="ugv-input"
                  />
                </div>
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={handleCloseSchemeModal}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Scheme"}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Add / Edit Component React Bootstrap Modal */}
      <Modal
        show={showComponentModal}
        onHide={handleCloseComponentModal}
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>
            {componentFormData.id !== null
              ? "Edit Component Detail"
              : "Add Component Detail"}
          </Modal.Title>
        </Modal.Header>
        <form onSubmit={handleComponentSubmit}>
          <Modal.Body>
            <div className="row g-3">
              <div className="col-md-6">{renderSchemeNameSelect()}</div>

              <div className="col-md-6">
                <div className="ugv-form-group">
                  <label className="ugv-label">Scheme Type</label>
                  <input
                    type="text"
                    name="scheme_type"
                    value={componentFormData.scheme_type}
                    disabled
                    readOnly
                    style={DISABLED_INPUT_STYLE}
                    className="ugv-input"
                  />
                </div>
              </div>

              <div className="col-md-6">
                <div className="ugv-form-group">
                  <label className="ugv-label">Financial Year</label>
                  <input
                    type="text"
                    name="financial_year"
                    value={componentFormData.financial_year}
                    onChange={handleComponentChange}
                    required
                    disabled
                    readOnly
                    style={DISABLED_INPUT_STYLE}
                    className="ugv-input"
                  />
                </div>
              </div>

              <div className="col-md-6">
                {renderHierarchySelect({
                  label: "Component",
                  fieldName: "component",
                  options: componentOptions,
                  disabled: !componentFormData.scheme_name,
                })}
              </div>

              <div className="col-md-6">
                {renderHierarchySelect({
                  label: "Sub Component",
                  fieldName: "sub_component",
                  options: subComponentOptions,
                  disabled: !componentFormData.component,
                })}
              </div>

              <div className="col-md-6">
                {renderHierarchySelect({
                  label: "Sub Component Unit",
                  fieldName: "sub_component_unit",
                  options: subComponentUnitOptions,
                  disabled: !componentFormData.sub_component,
                })}
              </div>

              <div className="col-md-6">
                <div className="ugv-form-group">
                  <label className="ugv-label">Physical</label>
                  <input
                    type="number"
                    step="any"
                    name="physical"
                    value={componentFormData.physical}
                    onChange={handleComponentChange}
                    required
                    className="ugv-input"
                  />
                </div>
              </div>

              <div className="col-md-6">
                <div className="ugv-form-group">
                  <label className="ugv-label">Financial</label>
                  <input
                    type="number"
                    step="any"
                    name="financial"
                    value={componentFormData.financial}
                    onChange={handleComponentChange}
                    required
                    className="ugv-input"
                  />
                </div>
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={handleCloseComponentModal}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Component"}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>
    </div>
  );
}

export default UdyanGhatakVivran;