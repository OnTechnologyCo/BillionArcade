// 그래픽 미지원/로딩 실패도 빈 화면 대신 복구 가능한 안내를 제공한다.
const loading=document.getElementById('loading');
import('./game.mjs').then(()=>{
  requestAnimationFrame(()=>requestAnimationFrame(()=>{loading.hidden=true;}));
}).catch(error=>{
  console.error('3D 초기화 오류',error);
  loading.replaceChildren();
  const title=document.createElement('span');title.textContent='3D 화면을 시작하지 못했습니다';
  const message=document.createElement('small');message.textContent='WebGL 2와 브라우저 하드웨어 가속이 필요합니다. Chrome 또는 Edge에서 하드웨어 가속을 켠 뒤 다시 실행해 주세요.';
  const retry=document.createElement('button');retry.className='primary';retry.textContent='다시 불러오기';retry.addEventListener('click',()=>location.reload());
  const home=document.createElement('a');home.href='/';home.textContent='아케이드 홈으로';
  loading.append(title,message,retry,home);
});