# Writes extension/practice/Sam-Rivera-Resume.pdf, the practice candidate's résumé, as a plain (uncompressed) PDF that JobFiller can read.
# Usage: python3 scripts/make-practice-resume.py extension/practice/Sam-Rivera-Resume.pdf
import sys
L = [
 ('B',18,'Sam Rivera'),
 ('R',10,'Operations Manager  |  Toronto, ON  |  sam.rivera.practice@example.com  |  +1 416-555-0187'),
 ('R',10,'linkedin.com/in/sam-rivera-practice  |  Practice candidate for the JobFiller tutorial'),
 ('G',6,''),
 ('B',12,'SUMMARY'),
 ('R',10,'Operations manager with 8 years running warehouse and fulfillment operations for grocery and'),
 ('R',10,'consumer-goods distribution. Leads large shift teams, builds Lean processes and ships on time.'),
 ('G',6,''),
 ('B',12,'EXPERIENCE'),
 ('B',10.5,'Operations Manager | Harbor Fresh Distribution | Toronto, ON | Mar 2021 - Present'),
 ('R',10,'- Lead a 45-person fulfillment team across two shifts in a 120,000 sq ft grocery warehouse.'),
 ('R',10,'- Cut order cycle time 32% by redesigning pick paths and rolling out Manhattan WMS.'),
 ('R',10,'- Raised on-time delivery from 91% to 98.5% for 300+ independent grocery stores.'),
 ('R',10,'- Own a $6.2M annual operating budget; reduced overtime spend 18% year over year.'),
 ('B',10.5,'Operations Supervisor | Maple Leaf Logistics | Mississauga, ON | Jun 2017 - Feb 2021'),
 ('R',10,'- Supervised 20 associates in inbound receiving and inventory control.'),
 ('R',10,'- Ran a Lean Six Sigma program that saved $380K a year; inventory accuracy reached 99.6%.'),
 ('R',10,'- Trained 12 team leads and wrote the site safety onboarding program (zero lost-time injuries).'),
 ('G',6,''),
 ('B',12,'EDUCATION'),
 ('B',10.5,'York University | Toronto, ON | Sep 2013 - May 2017'),
 ('R',10,'Bachelor of Commerce, Supply Chain Management'),
 ('G',6,''),
 ('B',12,'SKILLS'),
 ('R',10,'Lean Six Sigma, Manhattan WMS, S&OP planning, Vendor management, Budgeting and forecasting, Excel, Power BI'),
 ('G',6,''),
 ('B',12,'CERTIFICATIONS'),
 ('R',10,'Lean Six Sigma Green Belt; APICS CSCP'),
]
def esc(s): return s.replace('\\','\\\\').replace('(','\\(').replace(')','\\)')
y=750; ops=[]
for kind,size,text in L:
    if kind=='G': y-=size; continue
    y-= size+5
    font='F2' if kind=='B' else 'F1'
    ops.append(f'BT /{font} {size} Tf 56 {y} Td ({esc(text)}) Tj ET')
stream='\n'.join(ops).encode('latin-1')
objs=[b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
 b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
 b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
 b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
 b'<< /Length %d >>\nstream\n'%len(stream)+stream+b'\nendstream',
 b'<< /Title (Sam Rivera - Resume) /Author (JobFiller practice) >>']
out=b'%PDF-1.4\n'; offs=[]
for i,o in enumerate(objs,1): offs.append(len(out)); out+=b'%d 0 obj\n'%i+o+b'\nendobj\n'
x=len(out); out+=b'xref\n0 %d\n0000000000 65535 f \n'%(len(objs)+1)+b''.join(b'%010d 00000 n \n'%o for o in offs)
out+=b'trailer\n<< /Size %d /Root 1 0 R /Info 7 0 R >>\nstartxref\n%d\n%%%%EOF\n'%(len(objs)+1,x)
open(sys.argv[1],'wb').write(out)
