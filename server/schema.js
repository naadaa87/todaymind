// D1 테이블 정의와 첫 실행 시 기본 데이터
import { kst, addDays, today } from './util.js';

export const SCHEMA_VERSION = '4';

const DDL = [
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE, pw_hash TEXT, pw_salt TEXT,
    provider TEXT NOT NULL DEFAULT 'email', provider_id TEXT,
    nickname TEXT UNIQUE, bio TEXT, avatar TEXT DEFAULT '🌱|mint',
    role TEXT NOT NULL DEFAULT 'member', status TEXT NOT NULL DEFAULT 'active',
    points INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1,
    streak INTEGER NOT NULL DEFAULT 0, best_streak INTEGER NOT NULL DEFAULT 0, last_checkin TEXT,
    rank_public INTEGER NOT NULL DEFAULT 1, marketing INTEGER NOT NULL DEFAULT 0,
    rest_type TEXT, ref_code TEXT UNIQUE, referred_by INTEGER,
    fail_count INTEGER NOT NULL DEFAULT 0, locked_until INTEGER,
    signup_channel TEXT, created_at INTEGER NOT NULL, last_seen INTEGER,
    UNIQUE(provider, provider_id))`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'user', created_at INTEGER, expires_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS oauth_states (state TEXT PRIMARY KEY, provider TEXT, next TEXT, ref TEXT, created_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS points_ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, action TEXT NOT NULL, points INTEGER NOT NULL, ref TEXT, label TEXT, day TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_user ON points_ledger(user_id, action, day)`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_time ON points_ledger(created_at)`,
  `CREATE TABLE IF NOT EXISTS badges_earned (user_id INTEGER NOT NULL, badge_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(user_id, badge_id))`,
  `CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT, text TEXT, link TEXT, is_read INTEGER NOT NULL DEFAULT 0, created_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read)`,
  `CREATE TABLE IF NOT EXISTS checkins (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, day TEXT NOT NULL, weather TEXT NOT NULL, energy INTEGER, tags TEXT, memo TEXT, created_at INTEGER, UNIQUE(user_id, day))`,
  `CREATE INDEX IF NOT EXISTS idx_checkins_day ON checkins(day)`,
  `CREATE TABLE IF NOT EXISTS activities (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, type TEXT NOT NULL, value TEXT, day TEXT NOT NULL, hour INTEGER, created_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_act_user ON activities(user_id, type)`,
  `CREATE INDEX IF NOT EXISTS idx_act_day ON activities(day, type)`,
  `CREATE TABLE IF NOT EXISTS classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, category TEXT, title TEXT NOT NULL, summary TEXT, description TEXT,
    leader TEXT, leader_intro TEXT, area TEXT, place TEXT, address TEXT, price INTEGER NOT NULL DEFAULT 0, capacity INTEGER NOT NULL DEFAULT 10,
    duration INTEGER NOT NULL DEFAULT 90, emoji TEXT, color TEXT, includes TEXT, notice TEXT, lang TEXT DEFAULT 'ko', first_ok INTEGER NOT NULL DEFAULT 1,
    recur TEXT, status TEXT NOT NULL DEFAULT 'open', sort INTEGER NOT NULL DEFAULT 0, created_at INTEGER,
    unit TEXT NOT NULL DEFAULT 'person', team_size INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS class_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, class_id INTEGER NOT NULL, starts_at TEXT NOT NULL, capacity INTEGER, status TEXT NOT NULL DEFAULT 'open', UNIQUE(class_id, starts_at))`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_time ON class_sessions(starts_at)`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, class_id INTEGER NOT NULL, session_id INTEGER NOT NULL,
    people INTEGER NOT NULL DEFAULT 1, name TEXT, phone TEXT, memo TEXT, status TEXT NOT NULL DEFAULT 'requested', admin_memo TEXT,
    channel TEXT, created_at INTEGER NOT NULL, updated_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_session ON bookings(session_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id)`,
  `CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT, board TEXT NOT NULL, user_id INTEGER NOT NULL, title TEXT, body TEXT NOT NULL, class_id INTEGER,
    todak_count INTEGER NOT NULL DEFAULT 0, comment_count INTEGER NOT NULL DEFAULT 0, views INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'visible', pinned INTEGER NOT NULL DEFAULT 0, flagged INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL, updated_at INTEGER, anon INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_posts_board ON posts(board, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id)`,
  `CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'visible', flagged INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, anon INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id)`,
  `CREATE TABLE IF NOT EXISTS todaks (post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, created_at INTEGER, PRIMARY KEY(post_id, user_id))`,
  `CREATE INDEX IF NOT EXISTS idx_todaks_user ON todaks(user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, target_type TEXT, target_id INTEGER, user_id INTEGER, reason TEXT, status TEXT NOT NULL DEFAULT 'open', created_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS challenges (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE, title TEXT, summary TEXT, how TEXT, days INTEGER, points INTEGER, emoji TEXT, color TEXT, status TEXT NOT NULL DEFAULT 'open', sort INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS challenge_joins (user_id INTEGER NOT NULL, challenge_id INTEGER NOT NULL, joined_at INTEGER, days_done INTEGER NOT NULL DEFAULT 0, last_day TEXT, completed_at INTEGER, PRIMARY KEY(user_id, challenge_id))`,
  `CREATE TABLE IF NOT EXISTS challenge_logs (user_id INTEGER NOT NULL, challenge_id INTEGER NOT NULL, day TEXT NOT NULL, created_at INTEGER, PRIMARY KEY(user_id, challenge_id, day))`,
  `CREATE TABLE IF NOT EXISTS forms (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, user_id INTEGER, name TEXT, org TEXT, phone TEXT, email TEXT, payload TEXT, status TEXT NOT NULL DEFAULT 'new', memo TEXT, channel TEXT, created_at INTEGER NOT NULL, updated_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, day TEXT NOT NULL, hour INTEGER, dow INTEGER,
    vid TEXT, sid TEXT, user_id INTEGER, type TEXT NOT NULL, path TEXT, label TEXT, ref_host TEXT, channel TEXT,
    utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, device TEXT, lang TEXT, country TEXT,
    value INTEGER, scroll INTEGER, landing INTEGER DEFAULT 0, new_visitor INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_events_day ON events(day, type)`,
  `CREATE INDEX IF NOT EXISTS idx_events_sid ON events(sid)`,
  // v4: 마음 전시관
  `CREATE TABLE IF NOT EXISTS letters (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, user_id INTEGER NOT NULL, to_name TEXT, from_name TEXT, flowers TEXT, wrap TEXT, message TEXT,
    opens INTEGER NOT NULL DEFAULT 0, first_open INTEGER, status TEXT NOT NULL DEFAULT 'visible', created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_letters_user ON letters(user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS postits (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, text TEXT NOT NULL, color TEXT, anon INTEGER NOT NULL DEFAULT 1,
    hearts INTEGER NOT NULL DEFAULT 0, theme TEXT, status TEXT NOT NULL DEFAULT 'visible', created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_postits ON postits(status, theme, id)`,
  `CREATE TABLE IF NOT EXISTS postit_hearts (postit_id INTEGER NOT NULL, user_id INTEGER NOT NULL, created_at INTEGER, PRIMARY KEY(postit_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS capsules (user_id INTEGER NOT NULL, item TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, first_at INTEGER, PRIMARY KEY(user_id, item))`,
  `CREATE TABLE IF NOT EXISTS capsule_pulls (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, item TEXT NOT NULL, dup INTEGER NOT NULL DEFAULT 0, day TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_pulls_user ON capsule_pulls(user_id, day)`,
  `CREATE TABLE IF NOT EXISTS pairs (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, user_id INTEGER, a_name TEXT, rel TEXT, a_answers TEXT, a_values TEXT,
    b_name TEXT, b_user_id INTEGER, b_guess TEXT, b_answers TEXT, b_values TEXT, ip_hash TEXT, created_at INTEGER NOT NULL, done_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS idx_pairs_user ON pairs(user_id)`,
  `CREATE TABLE IF NOT EXISTS arts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, title TEXT, params TEXT NOT NULL, hearts INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'visible', created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS art_hearts (art_id INTEGER NOT NULL, user_id INTEGER NOT NULL, created_at INTEGER, PRIMARY KEY(art_id, user_id))`,
];

// 이미 운영 중인 DB에 새 열을 더함 (이미 있으면 건너뜀)
const ALTERS = [
  "ALTER TABLE posts ADD COLUMN anon INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE comments ADD COLUMN anon INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE classes ADD COLUMN unit TEXT NOT NULL DEFAULT 'person'",
  "ALTER TABLE classes ADD COLUMN team_size INTEGER NOT NULL DEFAULT 1",
];

const DUO = [
  { kind: 'duo', category: 'sound', title: '둘이 듣는 사운드 쉼', emoji: '👫', color: 'lilac', price: 50000, unit: 'team', team_size: 2, capacity: 8, duration: 80,
    area: '홍대', place: '쏘플파티룸 (지점은 확정 후 안내)', summary: '연인, 친구, 가족과 나란히 누워 듣는 80분. 둘만의 매트에서 쉬어 가요.',
    description: '두 사람이 한 매트를 나눠 쓰는 프라이빗 구성이에요. 처음 15분은 둘이 숨을 맞추고, 40분은 싱잉볼 소리 속에서 쉬고, 마지막 25분은 질문 카드 세 장으로 서로에게 오늘의 마음을 물어요. 끝나면 두 사람의 우리 사이 카드를 인쇄해 드려요.',
    includes: '2인 매트, 담요, 질문 카드, 우리 사이 카드 인쇄', notice: '2인 1팀 가격이에요. 예약할 때 팀 수를 골라 주세요.', recur: { dows: [5], time: '20:00' }, sort: 0 },
  { kind: 'duo', category: 'talk', title: '우리 사이 대화 살롱', emoji: '🗝️', color: 'peach', price: 60000, unit: 'team', team_size: 2, capacity: 6, duration: 90,
    area: '신촌', place: '레스텔 신촌', summary: '미션 카드를 하나씩 열며 서로를 알아 가는 2인 대화 체험.',
    description: '방탈출처럼 단계별 미션을 하나씩 열어 가며 가치관, 추억, 요즘 마음을 이야기해요. 진행자는 처음 안내만 하고 두 사람만의 시간을 지켜 드려요. 마지막 방에서는 서로에게 쓴 편지를 바꿔 읽어요.',
    includes: '미션 키트, 편지지, 따뜻한 음료', notice: '2인 1팀 가격이에요. 연인, 친구, 가족 누구와 와도 좋아요.', recur: { dows: [6], time: '14:00' }, sort: 0 },
];

const CLASSES = [
  { kind: 'oneday', category: 'sound', title: '싱잉볼 사운드 쉼', emoji: '🎐', color: 'mint', price: 35000, capacity: 15, duration: 90,
    area: '건대입구', place: '메가스팟 건대', summary: '누워서 듣기만 하면 되는 90분. 싱잉볼 울림에 몸을 맡기고 쉬어 가는 시간입니다.',
    description: '매트에 편하게 누워 싱잉볼과 공, 차임의 울림을 듣습니다. 처음 10분은 호흡으로 몸을 내려놓고, 50분은 소리 속에서 쉬고, 마지막 20분은 차 한 잔과 함께 오늘 느낀 것을 짧게 나눕니다. 나누기는 원하는 사람만 합니다.',
    includes: '매트, 담요, 눈베개, 따뜻한 차', notice: '편한 옷차림으로 오세요. 시작 10분 전부터 입장할 수 있습니다.', recur: { dows: [3], time: '19:30' }, sort: 1 },
  { kind: 'oneday', category: 'breath', title: '퇴근 후 숨 고르기', emoji: '🌬️', color: 'sky', price: 25000, capacity: 10, duration: 90,
    area: '신촌', place: '레스텔 신촌', summary: '하루 종일 굳은 어깨와 숨을 푸는 호흡·스트레칭 클래스.',
    description: '의자에 앉아서도 따라 할 수 있는 호흡법 세 가지를 배우고, 목·어깨·등을 천천히 풉니다. 집에 가서 혼자 해 볼 수 있도록 5분 루틴 카드를 드립니다.',
    includes: '매트, 5분 루틴 카드', notice: '운동복이 아니어도 괜찮습니다.', recur: { dows: [2], time: '19:30' }, sort: 2 },
  { kind: 'oneday', category: 'writing', title: '나에게 쓰는 편지', emoji: '✉️', color: 'peach', price: 28000, capacity: 10, duration: 90,
    area: '홍대', place: '쏘플파티룸 (지점은 확정 후 안내)', summary: '질문 카드를 따라 천천히 쓰다 보면 마음이 정리되는 글쓰기 시간.',
    description: '잘 쓰려고 하지 않아도 됩니다. 진행자가 건네는 질문 다섯 개에 답하듯 적다 보면, 마지막에는 한 달 뒤의 나에게 보내는 편지가 완성됩니다. 편지는 한 달 뒤 우편으로 보내 드립니다.',
    includes: '노트, 펜, 질문 카드, 편지 봉투', notice: '쓴 글은 원하지 않으면 누구에게도 보여 주지 않습니다.', recur: { dows: [4], time: '19:30' }, sort: 3 },
  { kind: 'oneday', category: 'tea', title: '차 한 잔 명상', emoji: '🍵', color: 'sage', price: 30000, capacity: 8, duration: 90,
    area: '신촌', place: '레스텔 신촌', summary: '차를 우리고, 향을 맡고, 천천히 마시는 동안 생각을 잠시 내려놓습니다.',
    description: '세 가지 차를 차례로 마시며 감각에 집중하는 연습을 합니다. 명상이 처음이어도 차를 마시는 일은 누구나 할 수 있어서 가장 쉽게 시작하기 좋은 클래스입니다.',
    includes: '차 세 종류, 다과', notice: '카페인이 걱정되면 미리 알려 주세요. 무카페인 차로 준비합니다.', recur: { dows: [6], time: '15:00' }, sort: 4 },
  { kind: 'meetup', category: 'walk', title: '말없이 걷기 모임', emoji: '🚶', color: 'sage', price: 0, capacity: 12, duration: 60,
    area: '성수', place: '서울숲 (모이는 곳은 신청 후 안내)', summary: '40분은 말없이 걷고, 20분은 따뜻한 음료를 마시며 이야기합니다.',
    description: '휴대폰은 가방에 넣고, 앞사람과 거리를 두고 천천히 걷습니다. 걷는 동안 들리는 소리와 발바닥 감각에 마음을 둡니다. 비가 오면 실내 프로그램으로 바뀝니다.',
    includes: '따뜻한 음료', notice: '편한 신발을 신고 오세요.', recur: { dows: [0], time: '09:00' }, sort: 5 },
  { kind: 'open', category: 'sound', title: '오늘마음 오픈 나이트', emoji: '🌙', color: 'lilac', price: 15000, capacity: 80, duration: 90,
    area: '건대입구', place: '메가스팟 건대 홀', summary: '한 달에 한 번, 큰 홀에서 다 같이 눕고 듣고 쉬는 밤.',
    description: '처음 오는 사람도 부담 없이 경험할 수 있는 큰 모임입니다. 짧은 호흡, 싱잉볼 사운드 쉼, 가벼운 움직임으로 구성되고, 끝나면 진행자들과 인사를 나눌 수 있습니다. 친구와 함께 오면 더 좋습니다.',
    includes: '매트, 담요', notice: '매트가 부족할 수 있어 요가 매트가 있으면 가져와 주세요.', recur: null, sort: 6, oneoff: 'lastFri' },
  { kind: 'program', category: 'talk', title: '번아웃 회복 4주', emoji: '🔥', color: 'peach', price: 160000, capacity: 12, duration: 120,
    area: '신촌', place: '레스텔 신촌', summary: '같은 사람들과 4주 동안 매주 만나 일과 쉼의 균형을 다시 세우는 소모임 프로그램.',
    description: '1주차 지친 이유 알아차리기, 2주차 몸의 신호 읽기, 3주차 경계 세우기, 4주차 나만의 쉼 계획 만들기. 매주 2시간 모임과 주중 10분 온라인 과제로 진행합니다. 치료 프로그램이 아니며, 상담이 필요한 경우 전문기관을 안내합니다.',
    includes: '4회 모임, 워크북, 주중 과제 안내, 기수 단톡방', notice: '첫 모임 시작일 기준으로 4주 연속 진행됩니다. 기수는 8명 이상 모이면 열립니다.', recur: null, sort: 7, oneoff: 'program' },
  { kind: 'online', category: 'breath', title: '아침 20분 함께 앉기', emoji: '☀️', color: 'sun', price: 0, capacity: 30, duration: 20,
    area: '온라인', place: '줌 (신청 후 링크 안내)', summary: '출근 전 20분, 카메라를 끄고 같은 시간에 함께 앉아 숨을 고릅니다.',
    description: '진행자의 짧은 안내 뒤 15분 동안 조용히 앉아 있습니다. 혼자서는 잘 안 되던 아침 루틴이 같이 하면 조금 쉬워집니다. 오픈 기간에는 무료입니다.',
    includes: '음성 안내', notice: '카메라와 마이크는 꺼도 됩니다.', recur: { dows: [1, 3, 5], time: '07:30' }, sort: 8 },
  { kind: 'oneday', category: 'sound', title: 'Sound Bath & Tea (English)', emoji: '🌏', color: 'sky', price: 35000, capacity: 12, duration: 90,
    area: '신촌', place: 'RESTEL Sinchon', summary: 'An English-language sound bath for people living in or visiting Seoul.',
    description: 'Lie down, breathe, and rest to singing bowls and gongs. We finish with Korean tea and an easy chat, so it is a gentle way to meet new friends in Seoul.',
    includes: 'Mat, blanket, eye pillow, tea', notice: 'Hosted in English. Korean speakers are welcome too.', lang: 'en', recur: { dows: [6], time: '18:00' }, sort: 9 },
  { kind: 'retreat', category: 'walk', title: '하루 쉼 리트릿', emoji: '🏞️', color: 'sage', price: 120000, capacity: 16, duration: 420,
    area: '경기 근교', place: '장소 확정 후 안내', summary: '도시를 벗어나 숲길 걷기, 사운드 쉼, 따뜻한 한 끼로 채우는 하루.',
    description: '아침에 함께 출발해 숲길을 걷고, 점심을 먹고, 오후에는 사운드 쉼과 글쓰기로 하루를 정리합니다. 장소와 일정이 확정되면 알림 신청자에게 먼저 안내합니다.',
    includes: '이동, 점심, 프로그램', notice: '오픈 알림을 신청하면 가장 먼저 소식을 받을 수 있습니다.', recur: null, sort: 10, status: 'soon' },
];

const CHALLENGES = [
  { slug: 'phone-down', title: '잠들기 전 폰 내려놓기', emoji: '📵', color: 'lilac', days: 7, points: 150, summary: '잠들기 30분 전에는 휴대폰을 손에서 놓아요.', how: '자기 전 휴대폰을 침대에서 먼 곳에 두고, 다음 날 아침에 인증해요.' },
  { slug: 'thanks', title: '하루 한 줄 감사', emoji: '🙏', color: 'peach', days: 7, points: 120, summary: '오늘 고마웠던 일을 한 줄로 남겨요.', how: '작은 일도 괜찮아요. 쓰고 나면 인증 버튼을 눌러요.' },
  { slug: 'morning-breath', title: '아침 1분 호흡', emoji: '🌅', color: 'sun', days: 5, points: 100, summary: '일어나자마자 1분, 숨부터 고르고 하루를 시작해요.', how: '오늘의 쉼에 있는 호흡 도구로 1분만 해도 충분해요.' },
  { slug: 'walk-20', title: '하루 20분 걷기', emoji: '👟', color: 'sage', days: 14, points: 200, summary: '목적지 없이 20분, 천천히 걸어요.', how: '출퇴근길 한 정거장 먼저 내려 걸어도 좋아요.' },
  { slug: 'sns-pause', title: '디지털 쉼표', emoji: '🔕', color: 'sky', days: 3, points: 80, summary: 'SNS 앱은 하루 1시간까지만.', how: '앱 사용 시간 제한을 걸어 두면 쉬워요.' },
  { slug: 'weather-21', title: '마음 날씨 21일', emoji: '🌤️', color: 'mint', days: 21, points: 300, summary: '3주 동안 매일 마음 날씨를 남겨요.', how: '마음 날씨를 기록하면 자동으로 인증돼요.' },
  { slug: 'meditate-7', title: '하루 한 번 명상 7일', emoji: '🧘', color: 'lilac', days: 7, points: 150, summary: '짧아도 좋아요. 매일 한 번, 명상을 끝까지 들어요.', how: '명상을 끝까지 마치면 자동으로 인증돼요.' },
];

function lastFridays(fromDay, months = 3) {
  const out = [];
  let d = new Date(fromDay + 'T00:00:00Z');
  for (let m = 0; m < months; m++) {
    const y = d.getUTCFullYear(), mo = d.getUTCMonth();
    const last = new Date(Date.UTC(y, mo + 1, 0));
    while (last.getUTCDay() !== 5) last.setUTCDate(last.getUTCDate() - 1);
    const s = last.toISOString().slice(0, 10);
    if (s >= fromDay) out.push(s);
    d = new Date(Date.UTC(y, mo + 1, 1));
  }
  return out;
}

let readyPromise = null;
export function ready(env) {
  if (!env.DB) throw new Error('DB binding missing');
  if (!readyPromise) readyPromise = init(env.DB).catch((e) => { readyPromise = null; throw e; });
  return readyPromise;
}

async function init(db) {
  try {
    const row = await db.prepare("SELECT value FROM settings WHERE key = 'schema_version'").first();
    if (row && JSON.parse(row.value) === SCHEMA_VERSION) return;
  } catch { /* 처음 실행 */ }
  await db.batch(DDL.map((s) => db.prepare(s)));
  for (const a of ALTERS) { try { await db.prepare(a).run(); } catch { /* 이미 있음 */ } }
  await seed(db);
  await seedV4(db);
  await db.prepare("INSERT INTO settings (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .bind(JSON.stringify(SCHEMA_VERSION)).run();
}

async function insertClass(db, c, now) {
  const r = await db.prepare(`INSERT INTO classes (kind, category, title, summary, description, leader, leader_intro, area, place, price, capacity, duration, emoji, color, includes, notice, lang, recur, status, sort, created_at, unit, team_size)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
    c.kind, c.category, c.title, c.summary, c.description, '오늘마음 진행팀', '진행자는 클래스 확정 안내와 함께 소개해 드립니다.',
    c.area, c.place, c.price, c.capacity, c.duration, c.emoji, c.color, c.includes, c.notice, c.lang || 'ko',
    c.recur ? JSON.stringify(c.recur) : null, c.status || 'open', c.sort, now, c.unit || 'person', c.team_size || 1).run();
  return r.meta.last_row_id;
}

// v4에서 새로 생긴 기본 데이터 (기존 DB에도 한 번만 추가)
async function seedV4(db) {
  const now = Date.now();
  for (const c of DUO) {
    const has = await db.prepare('SELECT 1 FROM classes WHERE title = ?').bind(c.title).first();
    if (!has) await insertClass(db, c, now);
  }
  for (const [i, c] of CHALLENGES.entries()) {
    await db.prepare('INSERT OR IGNORE INTO challenges (slug, title, summary, how, days, points, emoji, color, sort) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(c.slug, c.title, c.summary, c.how, c.days, c.points, c.emoji, c.color, i).run();
  }
  const wall = await db.prepare("SELECT 1 FROM settings WHERE key = 'wall'").first();
  if (!wall) await db.prepare("INSERT INTO settings (key, value) VALUES ('wall', ?)").bind(JSON.stringify({ id: '2026-winter', title: '올해의 나에게, 한마디', desc: '한 해를 지나온 나에게, 또는 누군가에게 짧은 응원을 남겨 주세요. 포스트잇은 이름 없이 붙어요.' })).run();
  await fillRecurring(db, true);
}

async function seed(db) {
  const now = Date.now();
  const hasClass = await db.prepare('SELECT COUNT(*) AS n FROM classes').first();
  if (!hasClass.n) {
    const t = today();
    for (const c of CLASSES) {
      const id = await insertClass(db, c, now);
      let dates = [];
      if (c.oneoff === 'lastFri') dates = lastFridays(t).map((d) => d + 'T19:30');
      if (c.oneoff === 'program') {
        let d = addDays(t, 7);
        while (new Date(d + 'T00:00:00Z').getUTCDay() !== 1) d = addDays(d, 1);
        dates = [d + 'T19:30', addDays(d, 35) + 'T19:30'];
      }
      for (const s of dates) await db.prepare('INSERT OR IGNORE INTO class_sessions (class_id, starts_at) VALUES (?, ?)').bind(id, s).run();
    }
  }
  const hasCh = await db.prepare('SELECT COUNT(*) AS n FROM challenges').first();
  if (!hasCh.n) {
    let i = 0;
    for (const c of CHALLENGES) {
      await db.prepare('INSERT OR IGNORE INTO challenges (slug, title, summary, how, days, points, emoji, color, sort) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(c.slug, c.title, c.summary, c.how, c.days, c.points, c.emoji, c.color, i++).run();
    }
  }
  // 운영 계정(공지 작성자)
  let official = await db.prepare("SELECT id FROM users WHERE provider = 'system' AND provider_id = 'official'").first();
  if (!official) {
    const r = await db.prepare(`INSERT INTO users (provider, provider_id, nickname, bio, avatar, role, status, rank_public, created_at)
      VALUES ('system','official','오늘마음','오늘마음 운영팀입니다.','🌿|mint','admin','active',0,?)`).bind(now).run();
    official = { id: r.meta.last_row_id };
    const notices = [
      ['오늘마음에 오신 것을 환영해요', '오늘마음은 퇴근 후, 주말에, 잠들기 전에 마음이 쉬어 갈 자리를 함께 찾는 곳이에요.\n\n이곳에서 할 수 있는 일\n· 클래스와 모임을 찾아 예약하기\n· 오늘의 쉼에서 호흡, 소리 풍경, 마음 카드로 잠깐 쉬기\n· 마음 날씨를 기록하고 나의 흐름 보기\n· 챌린지로 작은 습관 만들기\n· 커뮤니티에서 서로 토닥이기\n\n활동할 때마다 마음씨가 쌓이고, 씨앗에서 숲까지 등급이 자라요. 천천히, 편하게 둘러보세요.'],
      ['커뮤니티 이용 약속', '1. 여기서 들은 이야기는 밖으로 가져가지 않아요.\n2. 조언보다 먼저 들어 주세요. 토닥 하나로도 충분할 때가 많아요.\n3. 진단하거나 치료를 권하지 않아요. 우리는 전문가가 아니라 함께 쉬는 사람들이에요.\n4. 광고, 포교, 투자 권유, 개인 연락처 요구는 금지예요. 신고가 들어오면 운영자가 확인해요.\n5. 많이 힘든 순간에는 혼자 견디지 말고 자살예방상담전화 109(24시간)나 정신건강위기상담전화 1577-0199에 연락해 주세요.'],
    ];
    for (const [title, body] of notices) {
      await db.prepare("INSERT INTO posts (board, user_id, title, body, pinned, created_at) VALUES ('notice', ?, ?, ?, 1, ?)").bind(official.id, title, body, now).run();
    }
  }
  const open = await db.prepare("SELECT value FROM settings WHERE key = 'open_day'").first();
  if (!open) await db.prepare("INSERT INTO settings (key, value) VALUES ('open_day', ?)").bind(JSON.stringify(today())).run();
}

// 반복 일정이 있는 클래스의 앞으로 4주 회차를 채움 (한 isolate당 30분에 한 번)
let lastFill = 0;
export async function fillRecurring(db, force = false) {
  if (!force && Date.now() - lastFill < 30 * 60e3) return;
  lastFill = Date.now();
  const rows = (await db.prepare("SELECT id, recur FROM classes WHERE recur IS NOT NULL AND status = 'open'").all()).results;
  const t = today();
  const stmts = [];
  for (const c of rows) {
    let r; try { r = JSON.parse(c.recur); } catch { continue; }
    if (!r || !Array.isArray(r.dows) || !/^\d{2}:\d{2}$/.test(r.time || '')) continue;
    for (let i = 1; i <= 28; i++) {
      const d = addDays(t, i);
      if (r.dows.includes(new Date(d + 'T00:00:00Z').getUTCDay())) {
        stmts.push(db.prepare('INSERT OR IGNORE INTO class_sessions (class_id, starts_at) VALUES (?, ?)').bind(c.id, `${d}T${r.time}`));
      }
    }
  }
  if (stmts.length) await db.batch(stmts);
}

export async function getSetting(db, key, fallback = null) {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  if (!row) return fallback;
  try { return JSON.parse(row.value); } catch { return fallback; }
}
export async function setSetting(db, key, value) {
  await db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, JSON.stringify(value)).run();
}
export { kst };
