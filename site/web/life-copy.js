import {t as tr} from './copy/index.js';
// Language-ready labels: translate this dictionary, not the domain rules.
export const LIFE_COPY={
 tabs:{routine:tr("routine.tab"),habits:tr("progress.habits_2"),goals:tr("progress.goals"),checkin:tr("progress.check_in_2"),money:tr("progress.money")},
 category:{health:tr("progress.health"),career:tr("progress.career"),relationships:tr("progress.relationships"),money:tr("progress.money")},
 categoryIcon:{health:'♥',career:'↗',relationships:'♡',money:'₹'},
 moods:{great:tr("progress.great"),good:tr("progress.good"),okay:tr("progress.okay"),low:tr("progress.low"),rough:tr("progress.rough")},
 progress:{win:tr("progress.made_progress"),steady:tr("progress.kept_going"),rest:tr("progress.needed_rest")},
 firstHabits:[[tr("progress.move_for_10_minutes"),'health'],[tr("progress.read_for_10_minutes"),'career'],[tr("progress.reach_out_to_someone"),'relationships'],[tr("progress.track_my_spending"),'money']],
 visibility:{'only me':tr("progress.only_me"),buddies:tr("progress.buddies"),group:tr("progress.group_share_manually"),public:tr("progress.public_share_manually")}
};
