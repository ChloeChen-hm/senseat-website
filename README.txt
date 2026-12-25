SENSEAT 网站交接说明
==================

一、打开网站

1. 将整个 ZIP 解压到本地。不要在压缩包预览窗口中打开网页。
2. 用电脑上的 Chrome、Safari 或 Edge 打开 SENSEAT-Website 文件夹中的 index.html。
3. 要在另一台电脑复刻网站，复制整个文件夹并保留里面的文件名和目录结构即可。

网站使用 HTML、CSS 和 JavaScript。无需安装依赖、编译、配置 API 密钥或连接数据库。
页面、影片、语音和交互演示都使用本地文件。点击论文、机构或其他网站的外部链接时才需要联网。

二、修改网站

index.html       页面入口、文案、团队介绍、价格和各部分的结构
styles.css       配色、排版、动画、移动端布局和无障碍显示样式
site.js          旋转模型、灯光、缩放、影片字幕与时间点、语音、扫描、搜索挑战、购买演示和联系表单
logo.png         导航栏、页脚及浏览器标签页使用的标志
film.mp4         白底带英文说明的 SENSEAT - Hardware 产品演示影片，1080p，时长 72 秒
audio/           5 段 MP3 语音，包含找勺子和刀具、剪刀警告
fonts/           内嵌 Inter 字体的样式文件及字体许可
images/          原型照片、标签、接线图、厨房插画及旋转展示图片

用文本编辑器按 UTF-8 保存修改，然后刷新浏览器。
· 修改拟定售价时，请在 index.html 中同时更新 value="199" 和显示文字 US$199。购买演示会按 value 自动计算总价。团队介绍在 Our story 区域。
· 导航栏的 Get SENSEAT 直达价格区。Preview the store 打开购买演示，不收款、不创建订单。Discuss a pilot 打开机构合作咨询表单。
· Contact Us 默认留空收件人。访客可复制咨询内容，或在自己的邮件应用中补上地址再发送。网站不会自动发送或保存留言。
  若要设置公开收件人，在 index.html 中搜索 data-recipient=""，将团队邮箱填在这对双引号之间。
· 两处旋转模型共用 images/spin-00.webp 至 spin-35.webp，按每帧 10 度排列。
  如果更换角度或构图，需同步调整 site.js 中 ledPositions 的灯珠坐标和 Design 区域的部件标注。
· 更换影片时，请同步更新 index.html 中 data-film 的场景起点和 site.js 中 narration 的字幕时间。
· 更换语音时，请保留 MP3 文件名，或同步修改 site.js 中 clips 的文件名和字幕。
· 标签扫描使用预设样本和对应结果。更换图片时请同步修改扫描文案及 site.js 中的 regions。
· 这里交付的是可编辑的网站及其展示素材。网页中的设备功能为演示，运行网站不需要原始三维建模工程、硬件固件或模型权重。

三、发布到静态网站

将包含 index.html 的目录设为网站发布根目录。使用文件上传时，将 index.html、styles.css、
site.js、logo.png、film.mp4 和 audio、fonts、images 三个文件夹一起放到站点根目录。
README.txt 仅供交接，可留在本地。无需构建命令。请保留文件名的大小写和字体许可。
提交评审前，请用未登录的浏览器验证公开网址能直接打开网页。请勿提交本地地址或 ZIP 下载链接。

四、快速检查

打开首页，拖动模型并点亮灯珠，测试放大和影片播放。
在 Features 区域测试样本扫描、语音和搜索挑战。在 Design 区域测试部件标注和影片章节。
在 Get SENSEAT 中点击 Preview the store，选择两台设备，确认总价为单价的两倍。点击 Discuss a pilot，选择合作类型并测试复制邮件内容。
在 Technology 区域展开第一项，放大接线图并拖动电机模拟滑块。
如图片或音视频缺失，请确认压缩包已完整解压，且各文件相对于 index.html 的位置未变。
