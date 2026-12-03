# Live research evidence

`urls.json` lists the provided references plus additional Workable, Workday and SmartRecruiters pages found through public search. `observed-forms.json` is the original read-only DOM collection, with collection timestamps, employers, URLs, input types, options observed in the DOM, required flags and visibility. `questions.json` adds deterministic intent classification and flattens the records. Rebuild it with `node tests/research/build-dataset.cjs`.

These are observations, not assertions that an ATS works end to end. An available job description, search box or sharing control does not count as an application form. Workday's MLSE description and the SmartRecruiters one-click URL did not expose application fields in this session. ShipBob and AlphaSense exposed only three controls; their full application questions were not observable. Unopened custom menus and conditional dependencies remain unknown. Radio controls can repeat the same original question. Unknown intents are deliberately retained.

No test resume was uploaded to an employer, no legal declarations were accepted, and no application was submitted. The sanitized Ashby HTML captures an empty public form for offline regression work. It has no executable scripts or applicant answers. The user-supplied question bank is regression input; observed records are kept separate from claims about forms that were not actually observed.

To repeat collection, use the ego-browser skill and call `collect(start,end)` from `collect.mjs` within an owned browser TaskSpace. The helper currently refers to the task/page labels used for this session; update those labels for a future session.
