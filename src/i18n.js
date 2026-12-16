// Scene order and fish IDs stay the same when the language changes.
const zh={
  title:'午夜水族馆',language:'EN',switchLanguage:'切换到英文',
  audioOn:'开启声音',audioOff:'关闭声音',audioError:'当前浏览器无法播放声音',
  tanks:['金鱼缸','水草缸','珊瑚缸'],chooseTank:'选择鱼缸',back:'返回小店',again:'返回鱼店',
  places:['装袋回家','家中鱼缸','梦空间','池塘放生'],choosePlace:'选择小鱼的去处',
  gestures:['轻戳鱼袋，晃一晃','选好材料，轻点缸内','轻点水中，撒下花瓣','轻点水面，唤小鱼过来'],
  breeds:['琉金','丹顶','红白','墨蝶','玉兔','三色','鎏金','红绿灯','孔雀鱼','神仙鱼','斑马鱼','蓝斗鱼','小丑鱼','蓝吊','蝶鱼','火焰仙','紫海金鱼'],
  separator:'、',look:'点选鱼缸，靠近看看',catchFish:'点击小鱼，渔网自动下水',miss:'差一点，再试试',
  bag:'我的鱼袋',packed:'已装满',manage:'管理鱼袋',openBag:'靠近鱼袋，选择场景',empty:'先捞一条喜欢的小鱼吧',
  full:'鱼袋已满，点右侧选择场景',bagCount:(n,total)=>(n?'选择场景，':'')+'鱼袋里有'+n+'条，最多'+total+'条',
  returnFish:tank=>'放回'+tank,startOver:'全部放回，重新捞鱼',
  garden:'喂鱼和布置鱼缸',undo:'撤销上一次布置',noSpace:'缸底已铺满，可以撤销上一次布置',
  tools:{feed:'鱼食',plant:'水草',sand:'细沙',stone:'卵石'},
  actions:{feed:'轻点鱼缸，撒下鱼食',plant:'点选位置，种一丛水草',sand:'点选位置，铺上细沙',stone:'点选位置，放入卵石'},
  hide:'隐藏界面',restore:'轻点画面恢复界面',close:'关闭',saveLabel:'保存壁纸',save:'保存壁纸',movie:'保存动态壁纸',
  loop:'8 秒循环  ·  无界面和声音',tall:'手机竖屏',wide:'电脑横屏',portrait:'竖屏',landscape:'横屏',
  photo:'保存静态照片',progress:'正在制作',cancel:'取消',saved:type=>'已生成 '+type+' 文件，请在下载中查看。',
  exportError:'当前浏览器无法导出，请使用新版 Chrome 打开此文件。',startError:'无法启动 3D 场景，请在支持 WebGL 2 的浏览器中打开。'
}
const en={
  title:'Midnight Aquarium',language:'中',switchLanguage:'Switch to Chinese',
  audioOn:'Turn sound on',audioOff:'Mute sound',audioError:'Sound is unavailable in this browser.',
  tanks:['Goldfish Tank','Planted Tank','Reef Tank'],chooseTank:'Choose a tank',back:'Back',again:'Shop',
  places:['Take Home','Fishbowl','Dream','Pond'],choosePlace:'Choose where your fish go',
  gestures:['Tap the bag to make it sway','Choose an item, then tap the bowl','Tap to scatter petals','Tap the water to call your fish'],
  breeds:['Ryukin','Redcap','Red and White','Black Butterfly','Jade Rabbit','Calico','Golden Fantail','Neon Tetra','Guppy','Angelfish','Zebra Danio','Blue Betta','Clownfish','Blue Tang','Butterflyfish','Flame Angelfish','Purple Anthias'],
  separator:', ',look:'Tap a tank to look closer',catchFish:'Tap a fish to catch it',miss:'Almost! Try again.',
  bag:'My bag',packed:'Full',manage:'Manage your fish',openBag:'Open your bag and choose a scene',empty:'Catch a fish first.',
  full:'Bag full. Tap it to choose a scene.',bagCount:(n,total)=>'Fish bag, '+n+' of '+total+' fish'+(n?'. Choose a scene.':''),
  returnFish:tank=>'Return to '+tank,startOver:'Return all and start over',
  garden:'Feed your fish and decorate the bowl',undo:'Undo last decoration',noSpace:'Bowl full. Undo a decoration to make room.',
  tools:{feed:'Food',plant:'Plants',sand:'Sand',stone:'Pebbles'},
  actions:{feed:'Tap the bowl to feed your fish',plant:'Tap to plant a sprig',sand:'Tap to pour sand',stone:'Tap to add pebbles'},
  hide:'Hide controls',restore:'Tap to show the controls',close:'Close',saveLabel:'Wallpaper',save:'Save wallpaper',movie:'Save live wallpaper',
  loop:'8 s loop  ·  No controls or sound',tall:'Phone',wide:'Desktop',portrait:'Portrait',landscape:'Landscape',
  photo:'Save still image',progress:'Rendering',cancel:'Cancel',saved:type=>type+' saved. Check your downloads.',
  exportError:'Try exporting in a recent version of Chrome.',startError:'Open the aquarium in a browser that supports WebGL 2.'
}
const key='midnight-aquarium.language'
export let text=zh
try{if(localStorage.getItem(key)==='en')text=en}catch{}
const byId=id=>document.getElementById(id)
export function titleFor(button,label){
  button.title=label
  button.setAttribute('aria-label',label)
}
export function translate(toggle=false){
  if(toggle){
    text=text===zh?en:zh
    try{localStorage.setItem(key,text===zh?'zh':'en')}catch{}
  }
  document.documentElement.lang=text===zh?'zh-CN':'en'
  document.title=text.title
  const lang=byId('language')
  lang.textContent=text.language
  titleFor(lang,text.switchLanguage)
  titleFor(byId('sound'),byId('sound').getAttribute('aria-pressed')==='true'?text.audioOff:text.audioOn)
  titleFor(byId('clean'),text.hide)
  titleFor(byId('undo'),text.undo)
  byId('manage').setAttribute('aria-label',text.manage)
  byId('shelves').setAttribute('aria-label',text.chooseTank)
  byId('places').setAttribute('aria-label',text.choosePlace)
  byId('garden').setAttribute('aria-label',text.garden)
  titleFor(byId('save'),text.save)
  for(const el of document.querySelectorAll('.dismiss'))el.setAttribute('aria-label',text.close)
  for(const el of document.querySelectorAll('[data-copy]'))el.textContent=text[el.dataset.copy]
  for(const el of document.querySelectorAll('button[data-tank]')){
    const name=text.tanks[el.dataset.tank]
    el.setAttribute('aria-label',name)
    el.querySelector('span').firstChild.nodeValue=name
  }
  for(const el of document.querySelectorAll('button[data-place]'))el.querySelector('span').textContent=text.places[el.dataset.place]
  for(const el of document.querySelectorAll('button[data-tool]')){
    el.querySelector('span').textContent=text.tools[el.dataset.tool]
    el.title=text.actions[el.dataset.tool]
  }
}
