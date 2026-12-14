/* 설정값 한 곳 (판매 전환 시 이 파일만 교체). 웹 설정값은 공개용이며 보안은 Firestore/Storage 규칙이 담당. */
window.APP_CONFIG = {
  appName: '쇼츠 오늘 편',
  firebase: {
    apiKey: 'AIzaSyA0SBhPmEha0SV5RqR-73HoGLXJgkt-QN4', authDomain: 'my-planner-tongshin2.firebaseapp.com',
    projectId: 'my-planner-tongshin2', storageBucket: 'my-planner-tongshin2.firebasestorage.app',
    messagingSenderId: '1094106178290', appId: '1:1094106178290:web:368afab633e695dc86a66b'
  },
  sdkBase: 'https://www.gstatic.com/firebasejs/10.12.2/',
  ownerId: 'boss',                 // 문서 ID = {ownerId}_{YYYY-MM-DD}
  collection: 'shorts_episodes',
  videoFile: 'video_phone.mp4',    // files[].name 기준
  slidePattern: /^slides\/s(\d+)\.jpg$/,
  platforms: [
    { id: 'yt', name: '유튜브' }, { id: 'tt', name: '틱톡' },
    { id: 'ig', name: '인스타' }, { id: 'fb', name: '페이스북' }
  ],
  tiktokNote: '틱톡에 올릴 때 "AI 생성 콘텐츠" 표시를 켜 주세요.',
  demoDir: 'demo'
};
