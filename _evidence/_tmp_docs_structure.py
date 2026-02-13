import json, os
root=r'C:\Users\edgol\Desktop\openclaw-main\openclaw-main\docs'
with open(os.path.join(root,'docs.json'),'r',encoding='utf-8') as f:
    data=json.load(f)

def render_nav(nav):
    out=[]
    for lang in nav.get('languages',[]):
        out.append(f"## Language: {lang.get('language')}")
        for tab in lang.get('tabs',[]):
            out.append(f"- Tab: {tab.get('tab')}")
            for group in tab.get('groups',[]):
                if isinstance(group, dict) and 'group' in group:
                    out.append(f"  - Group: {group.get('group')}")
                    pages=group.get('pages',[])
                    if pages:
                        for p in pages:
                            if isinstance(p, dict):
                                out.append(f"    - Subgroup: {p.get('group')}")
                                for sp in p.get('pages',[]):
                                    out.append(f"      - Page: {sp}")
                            else:
                                out.append(f"    - Page: {p}")
                else:
                    out.append(f"  - Group: {group}")
    return '\n'.join(out)

structure = "# Docs structure (from docs.json navigation)\n" + render_nav(data.get('navigation',{})) + "\n\n"
report_path=r'C:\Users\edgol\Desktop\simple\_evidence\upstream-docs-notes.md'
with open(report_path,'r',encoding='utf-8') as f:
    report=f.read()
with open(report_path,'w',encoding='utf-8') as f:
    f.write(structure+report)
print('Prepended structure')
