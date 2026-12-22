import React, { useState, useEffect } from "react";
import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import Table from "react-bootstrap/Table";
import "../../../assets/css/udyanghatakvivran.css";

const SCHEME_API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/scheme-name/";

const COMPONENT_API_URL =
  "https://dhotehri.in/tehrihorticulture/tehrihorticulture_backend/api/component-physical-financial/";

const SCHEME_TYPE_OPTIONS = [
  "Center Type",
  "District Type",
  "State Type",
  "Central",
];

const CUSTOM_OPTION_VALUE = "__CUSTOM__";

const INITIAL_SCHEME_FORM = {
  id: null,
  scheme_name: "",
  scheme_type: "Center Type",
  financial_year: "2026-27",
};

const INITIAL_COMPONENT_FORM = {
  id: null,
  scheme_name: "",
  scheme_type: "Central",
  financial_year: "2026-27",
  component: "",
  sub_component: "",
  sub_component_unit: "",
  physical: "",
  financial: "",
};

const INITIAL_CUSTOM_FLAGS = {
  scheme_name: false,
  scheme_type: false,
  component: false,
  sub_component: false,
  sub_component_unit: false,
};

function UdyanGhatakVivran() {
  // Scheme Name state
  const [schemes, setSchemes] = useState([]);
  const [selectedSchemeIds, setSelectedSchemeIds] = useState([]);
  const [schemeFormData, setSchemeFormData] = useState(INITIAL_SCHEME_FORM);
  const [showSchemeModal, setShowSchemeModal] = useState(false);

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

  const fetchAllData = async () => {
    setLoading(true);
    setError("");
    try {
      await Promise.all([fetchSchemes(), fetchComponents()]);
    } catch (err) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Derived dropdown options from API responses
  const schemeNameOptions = [
    ...new Set([
      ...schemes.map((item) => item.scheme_name).filter(Boolean),
      ...components.map((item) => item.scheme_name).filter(Boolean),
    ]),
  ];

  const apiSchemeTypes = [
    ...new Set([
      ...schemes.map((item) => item.scheme_type).filter(Boolean),
      ...components.map((item) => item.scheme_type).filter(Boolean),
    ]),
  ];

  const componentSchemeTypeOptions =
    apiSchemeTypes.length > 0 ? apiSchemeTypes : SCHEME_TYPE_OPTIONS;

  const componentOptions = [
    ...new Set(components.map((item) => item.component).filter(Boolean)),
  ];

  const subComponentOptions = [
    ...new Set(components.map((item) => item.sub_component).filter(Boolean)),
  ];

  const subComponentUnitOptions = [
    ...new Set(
      components.map((item) => item.sub_component_unit).filter(Boolean)
    ),
  ];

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
          `Scheme ${isEditing ? "PUT" : "POST"} failed (${response.status}): ${errText}`
        );
      }

      handleCloseSchemeModal();
      await fetchSchemes();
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
      await fetchSchemes();
      window.alert("Schemes deleted successfully");
    } catch (err) {
      setError(err.message || "Failed to delete scheme(s)");
    } finally {
      setSubmitting(false);
    }
  };

  // --- Component Physical & Financial Modal & CRUD ---
  const handleShowAddComponentModal = () => {
    setComponentFormData({
      ...INITIAL_COMPONENT_FORM,
      scheme_name: schemeNameOptions[0] || "",
      scheme_type: componentSchemeTypeOptions[0] || "Central",
      component: componentOptions[0] || "",
      sub_component: subComponentOptions[0] || "",
      sub_component_unit: subComponentUnitOptions[0] || "",
    });
    setCustomComponentFields({
      scheme_name: schemeNameOptions.length === 0,
      scheme_type: false,
      component: componentOptions.length === 0,
      sub_component: subComponentOptions.length === 0,
      sub_component_unit: subComponentUnitOptions.length === 0,
    });
    setError("");
    setShowComponentModal(true);
  };

  const handleShowEditComponentModal = (item) => {
    const schemeNameVal = item.scheme_name || "";
    const typeVal = item.scheme_type || "";
    const compVal = item.component || "";
    const subCompVal = item.sub_component || "";
    const unitVal = item.sub_component_unit || "";

    setComponentFormData({
      id: item.id,
      scheme_name: schemeNameVal,
      scheme_type: typeVal,
      financial_year: item.financial_year || "2026-27",
      component: compVal,
      sub_component: subCompVal,
      sub_component_unit: unitVal,
      physical: item.physical ?? "",
      financial: item.financial ?? "",
    });

    setCustomComponentFields({
      scheme_name:
        Boolean(schemeNameVal) && !schemeNameOptions.includes(schemeNameVal),
      scheme_type:
        Boolean(typeVal) && !componentSchemeTypeOptions.includes(typeVal),
      component: Boolean(compVal) && !componentOptions.includes(compVal),
      sub_component:
        Boolean(subCompVal) && !subComponentOptions.includes(subCompVal),
      sub_component_unit:
        Boolean(unitVal) && !subComponentUnitOptions.includes(unitVal),
    });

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

  const handleComponentDropdownChange = (fieldName, optionsList, e) => {
    const selectedValue = e.target.value;
    if (selectedValue === CUSTOM_OPTION_VALUE) {
      setCustomComponentFields((prev) => ({ ...prev, [fieldName]: true }));
      setComponentFormData((prev) => ({
        ...prev,
        [fieldName]: optionsList.includes(prev[fieldName])
          ? ""
          : prev[fieldName],
      }));
    } else {
      setCustomComponentFields((prev) => ({ ...prev, [fieldName]: false }));
      setComponentFormData((prev) => ({ ...prev, [fieldName]: selectedValue }));
    }
  };

  const handleSwitchBackToDropdown = (fieldName, optionsList) => {
    const fallbackValue = optionsList.includes(componentFormData[fieldName])
      ? componentFormData[fieldName]
      : optionsList[0] || "";
    setCustomComponentFields((prev) => ({ ...prev, [fieldName]: false }));
    setComponentFormData((prev) => ({
      ...prev,
      [fieldName]: fallbackValue,
    }));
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
          `Component ${isEditing ? "PUT" : "POST"} failed (${response.status}): ${errText}`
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
      window.alert("Schemes deleted successfully");
    } catch (err) {
      setError(err.message || "Failed to delete component record(s)");
    } finally {
      setSubmitting(false);
    }
  };

  const renderSelectOrCustomInput = ({
    label,
    fieldName,
    options,
    placeholder,
  }) => {
    const isCustom = customComponentFields[fieldName];
    const hasOptions = options.length > 0;
    const currentVal = componentFormData[fieldName];
    const selectValue = options.includes(currentVal)
      ? currentVal
      : hasOptions
        ? options[0]
        : CUSTOM_OPTION_VALUE;

    return (
      <div className="ugv-form-group">
        <label className="ugv-label">{label}</label>
        {isCustom || !hasOptions ? (
          <div>
            <input
              type="text"
              name={fieldName}
              value={currentVal}
              onChange={handleComponentChange}
              required
              placeholder={placeholder}
              className="ugv-input"
            />
            {hasOptions && (
              <button
                type="button"
                onClick={() => handleSwitchBackToDropdown(fieldName, options)}
                className="ugv-btn-secondary mt-1"
              >
                Choose from list
              </button>
            )}
          </div>
        ) : (
          <select
            name={fieldName}
            value={selectValue}
            onChange={(e) =>
              handleComponentDropdownChange(fieldName, options, e)
            }
            required
            className="ugv-input"
          >
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value={CUSTOM_OPTION_VALUE}>+ Enter new {label}</option>
          </select>
        )}
      </div>
    );
  };

  return (
    <div className="ugv-container">
      {/* Section 1: Scheme Name */}
      <div className="ugv-header">
        <h2 className="ugv-title">Udyan Ghatak Vivran</h2>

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

      {error && <div className="ugv-error">{error}</div>}

      {loading ? (
        <p>Loading data...</p>
      ) : (
        <div className="ugv-table-wrapper">
          <Table striped bordered hover className="ugv-table">
            <thead>
              <tr>
                <th>Select</th>
                <th>ID</th>
                <th>Scheme Name</th>
                <th>Scheme Type</th>
                <th>Financial Year</th>
                <th>Updated At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {schemes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="ugv-cell-center">
                    No schemes found.
                  </td>
                </tr>
              ) : (
                schemes.map((scheme) => (
                  <tr key={scheme.id}>
                    <td className="ugv-cell-center">
                      <input
                        type="checkbox"
                        checked={selectedSchemeIds.includes(scheme.id)}
                        onChange={() => handleToggleSchemeSelect(scheme.id)}
                      />
                    </td>
                    <td>{scheme.id}</td>
                    <td>{scheme.scheme_name}</td>
                    <td>{scheme.scheme_type}</td>
                    <td>{scheme.financial_year}</td>
                    <td>{scheme.updated_at || scheme.created_at || "-"}</td>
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
          <h2 className="ugv-title">Component Physical & Financial</h2>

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

        {loading ? (
          <p>Loading component details...</p>
        ) : (
          <div className="ugv-table-wrapper">
            <Table striped bordered hover className="ugv-table">
              <thead>
                <tr>
                  <th>Select</th>
                  <th>ID</th>
                  <th>Scheme Name</th>
                  <th>Scheme Type</th>
                  <th>Financial Year</th>
                  <th>Component</th>
                  <th>Sub Component</th>
                  <th>Unit</th>
                  <th>Physical</th>
                  <th>Financial</th>
                  <th>Updated At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {components.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="ugv-cell-center">
                      No component records found.
                    </td>
                  </tr>
                ) : (
                  components.map((item) => (
                    <tr key={item.id}>
                      <td className="ugv-cell-center">
                        <input
                          type="checkbox"
                          checked={selectedComponentIds.includes(item.id)}
                          onChange={() => handleToggleComponentSelect(item.id)}
                        />
                      </td>
                      <td>{item.id}</td>
                      <td>{item.scheme_name}</td>
                      <td>{item.scheme_type}</td>
                      <td>{item.financial_year}</td>
                      <td>{item.component}</td>
                      <td>{item.sub_component}</td>
                      <td>{item.sub_component_unit}</td>
                      <td className="ugv-cell-right">{item.physical}</td>
                      <td className="ugv-cell-right">{item.financial}</td>
                      <td>{item.updated_at || item.created_at || "-"}</td>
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
              Close
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Add / Edit Component Physical & Financial React Bootstrap Modal (6 + 6 Columns) */}
      <Modal
        show={showComponentModal}
        onHide={handleCloseComponentModal}
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>
            {componentFormData.id !== null
              ? "Edit Component Physical & Financial"
              : "Add Component Physical & Financial"}
          </Modal.Title>
        </Modal.Header>
        <form onSubmit={handleComponentSubmit}>
          <Modal.Body>
            <div className="row g-3">
              <div className="col-md-6">
                {renderSelectOrCustomInput({
                  label: "Scheme Name",
                  fieldName: "scheme_name",
                  options: schemeNameOptions,
                  placeholder: "Pradhan Mantri Matsya Sampada Yojana",
                })}
              </div>

              <div className="col-md-6">
                {renderSelectOrCustomInput({
                  label: "Scheme Type",
                  fieldName: "scheme_type",
                  options: componentSchemeTypeOptions,
                  placeholder: "Enter Scheme Type (e.g. Central)",
                })}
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
                    placeholder="2026-27"
                    className="ugv-input"
                  />
                </div>
              </div>

              <div className="col-md-6">
                {renderSelectOrCustomInput({
                  label: "Component",
                  fieldName: "component",
                  options: componentOptions,
                  placeholder: "Aquaculture Development",
                })}
              </div>

              <div className="col-md-6">
                {renderSelectOrCustomInput({
                  label: "Sub Component",
                  fieldName: "sub_component",
                  options: subComponentOptions,
                  placeholder: "Fish Seed Production",
                })}
              </div>

              <div className="col-md-6">
                {renderSelectOrCustomInput({
                  label: "Sub Component Unit",
                  fieldName: "sub_component_unit",
                  options: subComponentUnitOptions,
                  placeholder: "Number or Hectare",
                })}
              </div>

              <div className="col-md-6">
                <div className="ugv-form-group-last">
                  <label className="ugv-label">Physical</label>
                  <input
                    type="number"
                    step="0.01"
                    name="physical"
                    value={componentFormData.physical}
                    onChange={handleComponentChange}
                    required
                    placeholder="150.00"
                    className="ugv-input"
                  />
                </div>
              </div>

              <div className="col-md-6">
                <div className="ugv-form-group-last">
                  <label className="ugv-label">Financial</label>
                  <input
                    type="number"
                    step="0.01"
                    name="financial"
                    value={componentFormData.financial}
                    onChange={handleComponentChange}
                    required
                    placeholder="2500000.00"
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
              Close
            </Button>
            <Button variant="primary" type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>
    </div>
  );
}

export default UdyanGhatakVivran;