const fs=require('node:fs'),path=require('node:path'),Q=require('../../extension/question-engine.js');
const records=JSON.parse(fs.readFileSync(path.join(__dirname,'observed-forms.json'),'utf8'));
const questions=records.flatMap(record=>record.questions.map(question=>({...question,employer:record.employer,ats:record.ats,sourceURL:record.url,collectionDate:record.collectionDate,semanticIntent:Q.classify(question.originalQuestion),provenance:'Read-only live DOM observation; no applications submitted. Unopened custom menu options and conditional dependencies remain unknown.'})));
fs.writeFileSync(path.join(__dirname,'questions.json'),JSON.stringify(questions,null,2)+'\n');console.log(questions.length+' observed controls/questions indexed; repeated radio controls may share a question.');
