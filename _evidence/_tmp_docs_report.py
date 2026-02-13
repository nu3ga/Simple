import os, re
root=r'C:\Users\edgol\Desktop\openclaw-main\openclaw-main\docs'
md_files=[]
for dirpath, dirnames, filenames in os.walk(root):
    for f in filenames:
        if f.lower().endswith('.md'):
            md_files.append(os.path.join(dirpath,f))
md_files.sort()

def summarize_md(path):
    with open(path,'r',encoding='utf-8') as f:
        lines=f.read().splitlines()
    sections=[]
    current=None
    buf=[]
    for line in lines:
        m=re.match(r'^(#{1,6})\s+(.*)', line)
        if m:
            if current is not None:
                sections.append((current, buf))
            current=line.strip()
            buf=[]
        else:
            if current is not None:
                buf.append(line)
    if current is not None:
        sections.append((current, buf))
    if not sections:
        para=[]
        for ln in lines:
            if ln.strip()=='' and para:
                break
            if ln.strip():
                para.append(ln)
        return {'headings':[], 'summary': ' '.join(para)[:400]}
    sec_summaries=[]
    for heading, blines in sections:
        text_lines=[]
        in_code=False
        for ln in blines:
            if ln.strip().startswith('```'):
                in_code=not in_code
                continue
            if in_code:
                continue
            if ln.strip().startswith('---') and not text_lines:
                continue
            if ln.strip():
                text_lines.append(ln.strip())
            else:
                if text_lines:
                    break
        para=' '.join(text_lines)
        sec_summaries.append((heading, para[:400]))
    return {'headings':sec_summaries}

out=[]
for path in md_files:
    rel=os.path.relpath(path, root)
    summ=summarize_md(path)
    out.append(f"# {rel}")
    if 'summary' in summ:
        out.append(f"- Summary: {summ['summary']}")
    for heading, para in summ.get('headings',[]):
        if para:
            out.append(f"- {heading}: {para}")
        else:
            out.append(f"- {heading}")
    out.append('')

report='\n'.join(out)
with open(r'C:\Users\edgol\Desktop\simple\_evidence\upstream-docs-notes.md','w',encoding='utf-8') as f:
    f.write(report)
print('Wrote report', len(report))
