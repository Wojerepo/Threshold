#!/bin/sh
# ART_CACHE=<cache dir> ./build.sh [names...]   rebuilds creatures one at a time (a few minutes each on two cores)
cd "$(dirname "$0")"; H="smiler faceling faceling_hostile duller skin_stealer partygoer stalker mangled observer"; O="clump neighborhood_watch troglosidae deathmoth_male deathmoth_female the_thing_on_level_7"
[ -f "$ART_CACHE/cre/out/human_ref.glb" ] || python3 human_ref.py
for n in ${@:-hound $H $O}; do case " $H " in *" $n "*) f=humanoids.py;; *) f=others.py;; esac; [ "$n" = hound ] && f=hound.py; echo "== $n $(date +%T)"; python3 -u $f $n 2>&1 | grep -vE "prune|^Info|bake "; done
