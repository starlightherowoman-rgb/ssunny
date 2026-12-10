const DEFAULT_PROFILE = {
  blogId: 'kimpo_no1',
  blogUrl: 'https://blog.naver.com/kimpo_no1',
  name: '김포 경동미르웰공인중개사사무소',
  shortName: '경동미르웰공인중개사',
  ceo: '김선희',
  registrationNo: '41570-2024-00136',
  businessLicenseNo: '795-60-00698',
  address: '경기도 김포시 태장로 741, 1층 115호',
  addressDetail: '김포 한강신도시 장기동 경동미르웰시티 1층 115호',
  phone: '031-990-2424',
  mobile: '010-3980-8972',
  email: 'ssunny7844@naver.com',
  intro:
    '김포지식산업센터의 중심 경동미르웰부동산중개입니다. 장기동·구래동·한강신도시 일대 지식산업센터, 사무실, 드라이브인 창고, 상가 매매·임대 및 세안고 수익형 부동산을 현장 중심으로 정확하게 중개합니다.',
  coordinates: {
    lat: 37.6414499,
    lng: 126.6844685,
  },
};

export async function handler() {
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      ...DEFAULT_PROFILE,
      lastSyncedAt: new Date().toISOString(),
    }),
  };
}
