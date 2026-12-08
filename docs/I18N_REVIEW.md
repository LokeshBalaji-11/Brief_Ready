# i18n Native Review Log

All Hindi (`hi`) and Telugu (`te`) strings in `frontend/src/locales/hi.json` and `frontend/src/locales/te.json` were machine-drafted during the initial frontend scaffold and require native speaker review for tone, domain accuracy ("evidence desk" / project brief terminology), and natural phrasing.

## Files Requiring Review

- `frontend/src/locales/hi.json` — all keys under:
  - `app.*` (`tagline`, `skipToContent`)
  - `nav.*` (`landing`, `workspace`, `trust`, `privacy`, `clientForm`)
  - `theme.*` (`label`, `light`, `dark`, `toggleAria`)
  - `language.*` (`label`, `selectAria`)
  - `states.*` (`confirmed`, `unclear`, `missing`)
  - `common.*` (`copy`, `copied`, `copySuccess`, `close`, `cancel`, `confirm`, `retry`, `loading`, `elapsed`, `clearData`, `clearDataConfirmTitle`, `clearDataConfirmBody`, `clearDataSuccess`, `notBuiltYetTitle`, `notBuiltYetBody`, `openWorkspace`)
  - `errors.*` (`defaultTitle`, `defaultBody`, `codeLabel`, `networkError`, `unknownError`, `privacyModeNoAi.*`)
  - `empty.*` (`defaultTitle`, `defaultBody`, `workspaceTitle`, `workspaceBody`)
  - `landing.*` (`badge`, `headline`, `subheadline`, `ctaWorkspace`, `ctaTrust`, `illustrationLabel`, `illustrationTitle`, `illustrationInputLabel`, `illustrationInputSample`, `illustrationOutputLabel`, `illustrationItem1`, `illustrationItem2`, `illustrationItem3`)
  - `workspace.sidebar.*`, `workspace.groups.*`, `workspace.tabs.*`, `workspace.panes.*`, `workspace.actions.*`, `workspace.privacy.*`, `workspace.items.*`, `workspace.verification.*`, `workspace.lexicon.*`, `workspace.contradictions.*`, `workspace.brief.*`, `workspace.questions.*`, `workspace.feasibility.*`, `workspace.negotiation.*`, `workspace.versions.*`, `workspace.risk.*`, `workspace.scope.*`, `workspace.changeOrder.*`, `workspace.inputSources.*`
  - `routes.trust.*`, `routes.privacy.*`, `routes.clientForm.*`
- `frontend/src/locales/te.json` — all keys under the same namespaces listed above.

## Specific Terms to Verify

| Key | English | Hindi (`hi`) | Telugu (`te`) |
| --- | --- | --- | --- |
| `app.tagline` | Calm evidence desk for messy client briefs | अव्यवस्थित क्लाइंट ब्रीफ के लिए शांत साक्ष्य डेस्क | అస్తవ్యస్తమైన క్లయింట్ బ్రీఫ్‌ల కోసం ప్రశాంతమైన సాక్ష్య డెస్క్ |
| `states.confirmed` | Confirmed | पुष्ट | నిర్ధారించబడింది |
| `states.unclear` | Unclear | अस्पष्ट | అస్పష్టం |
| `states.missing` | Missing | अनुपलब्ध | లోపించింది |
| `workspace.tabs.feasibility` | Feasibility | व्यवहार्यता | సాధ్యత |
| `workspace.tabs.negotiation` | Negotiation | वार्ता | చర్చలు |
| `workspace.tabs.changeOrder` | Change Order | परिवर्तन आदेश | మార్పు ఆదేశం |
| `workspace.tabs.intake` | Intake | इनटेक | ఇన్‌టేక్ |
