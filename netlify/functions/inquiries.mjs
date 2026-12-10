const INQUIRY_SMS_NUMBER = '010-3980-8972';

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: '잘못된 요청 형식입니다.' }),
    };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const inquiryType = typeof body.inquiryType === 'string' ? body.inquiryType.trim() : '매물 상담';
  const propertyTitle = typeof body.propertyTitle === 'string' ? body.propertyTitle.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (name.length < 2) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: '성함을 2자 이상 입력해 주세요.' }),
    };
  }

  const phoneDigits = phone.replace(/[^\d]/g, '');
  if (phoneDigits.length < 9 || phoneDigits.length > 12) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: '연락 가능한 전화번호를 정확히 입력해 주세요.' }),
    };
  }

  if (message.length < 5) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: '문의 내용을 5자 이상 간단히 작성해 주세요.' }),
    };
  }

  const smsLines = [
    '[경동미르웰부동산 상담문의]',
    `구분: ${inquiryType}`,
    `성함: ${name}`,
    `연락처: ${phone}`,
    propertyTitle ? `관심매물: ${propertyTitle}` : '',
    `내용: ${message}`,
  ].filter(Boolean);
  const smsBody = smsLines.join('\n');

  let serverSmsDispatched = false;
  const smsWebhookUrl = process.env.SMS_WEBHOOK_URL?.trim();
  if (smsWebhookUrl) {
    try {
      const webhookRes = await fetch(smsWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: INQUIRY_SMS_NUMBER, text: smsBody }),
        signal: AbortSignal.timeout(5000),
      });
      serverSmsDispatched = webhookRes.ok;
    } catch {
      serverSmsDispatched = false;
    }
  }

  return {
    statusCode: 201,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      ok: true,
      smsRecipient: INQUIRY_SMS_NUMBER,
      smsBody,
      serverSmsDispatched,
      confirmationMessage: serverSmsDispatched
        ? `${INQUIRY_SMS_NUMBER} 번호로 상담 문의 문자가 자동 전송되었습니다.`
        : `상담 문의가 접수되었으며 ${INQUIRY_SMS_NUMBER} 번호로 문자 전송 창이 열립니다. PC 환경에서는 아래 버튼이나 내용 복사를 이용해 주세요.`,
    }),
  };
}
