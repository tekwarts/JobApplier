# SAP SuccessFactors application wizard (Munich Re, career55.sapsf.eu/portalcareer#/ja), observed read-only 2026-12-02

Built from scoped SAP UI5 v2.15.4 web components (`ui5-*-xweb-dynamic-content`), real inputs inside shadow DOM.
All five wizard steps are in the DOM; only the active step is visible; later steps stay disabled until "Next".

Steps: 1 Getting Started · 2 Profile Information · 3 Job-Specific Information · 4 Additional Information · 5 Review

Step 1: `ui5-select` "How would you like to proceed?" (Resume/CV); `ui5-file-uploader` (shadow input[type=file],
accept .pdf,.doc,.docx,.txt,.rtf; placeholder "All files will be replaced on each upload"), caption "Resume/CV".

Field components (label = ui5-label in a ui5-form-item; ui5-input carries accessible-name = label; inner input aria-label = label):
- Free text `ui5-input type=Text maxlength=100`: First/Middle/Last Name, Home Phone, Mobile Phone, Address Line 1/2, City,
  Zip/Postal Code, "Target TOTAL annual compensation expectation (base + bonus)", "As applicable, please provide further details…",
  "Option to provide additional information on your eligibility…"
- Pick-lists `ui5-input show-suggestions show-clear-icon placeholder=Select data-testid=value-help-input` + `ui5-button[slot=icon]`:
  Mobile Phone - Country, Country (prefilled "Canada"), State/Region/Province, "Have you worked for Munich Re Group or its
  affiliates before?", "How did you hear about this position?", "Do you currently have unrestricted authorization to work in
  the country in which…", "What is your gender?", "Which of the following best describes your ethnicity?",
  "Do you identify as a member of the LGBTQ+ community?", "Are you a person living with a disability?"
- `ui5-checkbox required accessible-name=…`: "Opt in to receive SMS communications", "I Accept"
- `ui5-file-uploader`: Cover Letter, Supporting Documentation
