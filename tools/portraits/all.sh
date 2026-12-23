#!/bin/bash
# render + post everything (or the jobs given), three Blenders side by side
cd "$(dirname "$0")/../.."
J="${@:-pym_neutral tam_neutral quill_neutral tutt_neutral wick_neutral dobbs_neutral hob_neutral gasket_neutral qm_neutral hire_neutral pym_amused tam_grin quill_smirk tutt_charm wick_pain dobbs_scared hob_pleased gasket_happy qm_displeased pym_stern tam_angry quill_solemn tutt_worried wick_peace dobbs_smile hob_cross gasket_scared qm_still pym_grief tam_hurt}"
for g in 0 1 2; do tools/portraits/r.sh $(echo $J | tr ' ' '\n' | awk -v g=$g 'NR%3==g') | grep -E 'FAIL|Error:|, line' | grep -v HIPEW & done; wait
uv run -q --with pillow --with numpy --with scipy python tools/portraits/post.py $J
