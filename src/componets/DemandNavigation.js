import React from "react";
import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import NavDropdown from "react-bootstrap/NavDropdown";
import UKSasan from "../assets/images/UkSasan.png";
import "../assets/css/topnavbar.css";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCenter } from "./all_login/CenterContext";

const DemandNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const { clearCenter } = useCenter();

  const handleLogout = () => {
    clearCenter();
    logout();
    navigate("/", { replace: true });
  };

  const isActive = (path) => location.pathname === path;

  return (
    <Navbar expand="lg" className="bg-body-tertiary Dash-header" fixed="top">
      <Container fluid>
        <Navbar.Brand href="#home">
          <div className="dash-img d-flex justify-content-between mx-2">
            <img src={UKSasan} className="img-fluid" alt="UK Sasan" />
            <p>CENTER PANEL</p>
          </div>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" />
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="me-auto">
            {/* Standalone Link */}
            <Nav.Link
              active={isActive("/DemandGenerate")}
              onClick={() => navigate("/DemandGenerate")}
              style={{
                fontWeight: isActive("/DemandGenerate") ? "bold" : "normal",
              }}
            >
              डिमांड जनरेशन
            </Nav.Link>

            <Nav.Link
              active={isActive("/CenterTrainingRegistration")}
              onClick={() => navigate("/CenterTrainingRegistration")}
              style={{
                fontWeight: isActive("/CenterTrainingRegistration")
                  ? "bold"
                  : "normal",
              }}
            >
              प्रशिक्षण पंजीकरण
            </Nav.Link>
          
            
            <NavDropdown
              title="क्षेत्र एवं उत्पादन आँकड़े"
              id="entry-nav-dropdown"
              style={{
                fontWeight:
                  isActive("/FruitReport") ||
                  isActive("/VegetableReport") ||
                  isActive("/SpicesReport") ||
                  isActive("/FlowerReport")
                    ? "bold"
                    : "normal",
              }}
            >
              <NavDropdown.Item
                active={isActive("/FruitReport")}
                onClick={() => navigate("/FruitReport")}
                style={{
                  fontWeight: isActive("/FruitReport")
                    ? "bold"
                    : "normal",
                }}
              >
                फल  रिपोर्ट
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/FlowerReport")}
                onClick={() => navigate("/FlowerReport")}
                style={{
                  fontWeight: isActive("/FlowerReport")
                    ? "bold"
                    : "normal",
                }}
              >
                फूल  रिपोर्ट
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/VegetableReport")}
                onClick={() => navigate("/VegetableReport")}
                style={{
                  fontWeight: isActive("/VegetableReport")
                    ? "bold"
                    : "normal",
                }}
              >
                सब्जी  रिपोर्ट
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/SpicesReport")}
                onClick={() => navigate("/SpicesReport")}
                style={{
                  fontWeight: isActive("/SpicesReport")
                    ? "bold"
                    : "normal",
                }}
              >
                मसाला रिपोर्ट
              </NavDropdown.Item>
            </NavDropdown>

            <NavDropdown
              title="सेव की गई प्रविष्टियां"
              id="saved-entries-nav-dropdown"
              style={{
                fontWeight:
                  isActive("/SavedVegetableEntries") ||
                  isActive("/SavedFruitEntries") ||
                  isActive("/SavedFlowerEntries") ||
                  isActive("/SavedSpicesEntries")
                    ? "bold"
                    : "normal",
              }}
            >
              <NavDropdown.Item
                active={isActive("/SavedVegetableEntries")}
                onClick={() => navigate("/SavedVegetableEntries")}
                style={{
                  fontWeight: isActive("/SavedVegetableEntries")
                    ? "bold"
                    : "normal",
                }}
              >
                सेव की गई सब्जी प्रविष्टियां
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/SavedFruitEntries")}
                onClick={() => navigate("/SavedFruitEntries")}
                style={{
                  fontWeight: isActive("/SavedFruitEntries")
                    ? "bold"
                    : "normal",
                }}
              >
                सेव की गई फल प्रविष्टियां
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/SavedFlowerEntries")}
                onClick={() => navigate("/SavedFlowerEntries")}
                style={{
                  fontWeight: isActive("/SavedFlowerEntries")
                    ? "bold"
                    : "normal",
                }}
              >
                सेव की गई पुष्प प्रविष्टियां
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/SavedSpicesEntries")}
                onClick={() => navigate("/SavedSpicesEntries")}
                style={{
                  fontWeight: isActive("/SavedSpicesEntries")
                    ? "bold"
                    : "normal",
                }}
              >
                सेव की गई मसाला प्रविष्टियां
              </NavDropdown.Item>
            </NavDropdown>

            {/* Second Dropdown: सेवाएं (Services) */}
           
             {/* First Dropdown: एंट्री */}
            <NavDropdown
              title="डेटा एंट्री"
              id="entry-nav-dropdown"
              style={{
                fontWeight:
                  isActive("/DemandGenerate/CenterwiseEntry") ||
                  isActive("/DemandGenerate/KrishiwiseEntry")
                    ? "bold"
                    : "normal",
              }}
            >
              <NavDropdown.Item
                active={isActive("/DemandGenerate/CenterwiseEntry")}
                onClick={() => navigate("/DemandGenerate/CenterwiseEntry")}
                style={{
                  fontWeight: isActive("/DemandGenerate/CenterwiseEntry")
                    ? "bold"
                    : "normal",
                }}
              >
                केंद्रवार एंट्री
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/DemandGenerate/KrishiwiseEntry")}
                onClick={() => navigate("/DemandGenerate/KrishiwiseEntry")}
                style={{
                  fontWeight: isActive("/DemandGenerate/KrishiwiseEntry")
                    ? "bold"
                    : "normal",
                }}
              >
                कृषक एंट्री
              </NavDropdown.Item>
            </NavDropdown>

            {/* Second Dropdown: सेवाएं (Services) */}
            <NavDropdown
              title="सेवाएं"
              id="services-nav-dropdown"
              style={{
                fontWeight:
                  isActive("/CenterUdyanBill") ||
                  isActive("/GetViewLibrary") ||
                  isActive("/MonthAttendance") ||
                  isActive("/VetanMang")
                    ? "bold"
                    : "normal",
              }}
            >
              
            
              <NavDropdown.Item
                active={isActive("/GetViewLibrary")}
                onClick={() => navigate("/GetViewLibrary")}
                style={{
                  fontWeight: isActive("/GetViewLibrary") ? "bold" : "normal",
                }}
              >
                लाइब्रेरी
              </NavDropdown.Item>
            
              <NavDropdown.Item
                active={isActive("/VetanMang")}
                onClick={() => navigate("/VetanMang")}
                style={{
                  fontWeight: isActive("/VetanMang") ? "bold" : "normal",
                }}
              >
                वेतन मांग पत्र
              </NavDropdown.Item>
            </NavDropdown>

            {/* New Dropdown: किसान आवेदन (KisanAvedan) */}
            <NavDropdown
              title="किसान आवेदन"
              id="kisanavedan-nav-dropdown"
              style={{
                fontWeight:
                  isActive("/KisanAvedan") ||
                  isActive("/KisanAavedanPortal")
                    ? "bold"
                    : "normal",
              }}
            >
              <NavDropdown.Item
                active={isActive("/KisanAvedan")}
                onClick={() => navigate("/KisanAvedan")}
                style={{
                  fontWeight: isActive("/KisanAvedan") ? "bold" : "normal",
                }}
              >
                वर्मी (Vermi)
              </NavDropdown.Item>
              <NavDropdown.Item
                active={isActive("/KisanAavedanPortal")}
                onClick={() => navigate("/KisanAavedanPortal")}
                style={{
                  fontWeight: isActive("/KisanAavedanPortal") ? "bold" : "normal",
                }}
              >
                फेंसिंग (Fencing)
              </NavDropdown.Item>
                <NavDropdown.Item
                active={isActive("/DragfruitsAndKiwi")}
                onClick={() => navigate("/DragfruitsAndKiwi")}
                style={{
                  fontWeight: isActive("/DragfruitsAndKiwi") ? "bold" : "normal",
                }}
              >
              ड्रैगन फ्रूट (Dragonfruit)
              </NavDropdown.Item>
                <NavDropdown.Item
                active={isActive("/KiwiFruits")}
                onClick={() => navigate("/KiwiFruits")}
                style={{
                  fontWeight: isActive("/KiwiFruits") ? "bold" : "normal",
                }}
              >
               कीवी (Kiwi)
              </NavDropdown.Item>
            </NavDropdown>
          </Nav>

          {/* Account Dropdown */}
          <Nav className="ms-auto">
            <NavDropdown title="खाता" id="account-nav-dropdown" align="end">
              <NavDropdown.Item onClick={handleLogout}>लॉगआउट</NavDropdown.Item>
            </NavDropdown>
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default DemandNavigation;