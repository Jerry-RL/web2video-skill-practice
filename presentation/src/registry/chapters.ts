import type { ChapterDef } from "./types";
import ColdopenChapter from "../chapters/01-coldopen/Coldopen";
import { narrations as coldopenNarrations } from "../chapters/01-coldopen/narrations";
import AddressBarChapter from "../chapters/02-address-bar/AddressBar";
import { narrations as addressBarNarrations } from "../chapters/02-address-bar/narrations";
import SecurityGateChapter from "../chapters/03-security-gate/SecurityGate";
import { narrations as securityGateNarrations } from "../chapters/03-security-gate/narrations";
import DnsChapter from "../chapters/04-dns/Dns";
import { narrations as dnsNarrations } from "../chapters/04-dns/narrations";
import TcpChapter from "../chapters/05-tcp/Tcp";
import { narrations as tcpNarrations } from "../chapters/05-tcp/narrations";
import TlsChapter from "../chapters/06-tls/Tls";
import { narrations as tlsNarrations } from "../chapters/06-tls/narrations";
import HttpRequestChapter from "../chapters/07-http-request/HttpRequest";
import { narrations as httpRequestNarrations } from "../chapters/07-http-request/narrations";
import ServerResponseChapter from "../chapters/08-server-response/ServerResponse";
import { narrations as serverResponseNarrations } from "../chapters/08-server-response/narrations";
import HtmlParseChapter from "../chapters/09-html-parse/HtmlParse";
import { narrations as htmlParseNarrations } from "../chapters/09-html-parse/narrations";
import CssRenderChapter from "../chapters/10-css-render/CssRender";
import { narrations as cssRenderNarrations } from "../chapters/10-css-render/narrations";
import LayoutPaintChapter from "../chapters/11-layout-paint/LayoutPaint";
import { narrations as layoutPaintNarrations } from "../chapters/11-layout-paint/narrations";
import JavascriptChapter from "../chapters/12-javascript/Javascript";
import { narrations as javascriptNarrations } from "../chapters/12-javascript/narrations";
import SubresourcesChapter from "../chapters/13-subresources/Subresources";
import { narrations as subresourcesNarrations } from "../chapters/13-subresources/narrations";
import BrowserArchChapter from "../chapters/14-browser-arch/BrowserArch";
import { narrations as browserArchNarrations } from "../chapters/14-browser-arch/narrations";
import PipelineChapter from "../chapters/15-pipeline/Pipeline";
import { narrations as pipelineNarrations } from "../chapters/15-pipeline/narrations";
import ClosingChapter from "../chapters/16-closing/Closing";
import { narrations as closingNarrations } from "../chapters/16-closing/narrations";

export const CHAPTERS: ChapterDef[] = [
  { id: "coldopen", title: "冷开场", narrations: coldopenNarrations, Component: ColdopenChapter },
  { id: "address-bar", title: "地址栏与导航提交", narrations: addressBarNarrations, Component: AddressBarChapter },
  { id: "security-gate", title: "安全策略前置", narrations: securityGateNarrations, Component: SecurityGateChapter },
  { id: "dns", title: "DNS 解析", narrations: dnsNarrations, Component: DnsChapter },
  { id: "tcp", title: "TCP 连接", narrations: tcpNarrations, Component: TcpChapter },
  { id: "tls", title: "TLS 握手", narrations: tlsNarrations, Component: TlsChapter },
  { id: "http-request", title: "HTTP 请求", narrations: httpRequestNarrations, Component: HttpRequestChapter },
  { id: "server-response", title: "服务端响应", narrations: serverResponseNarrations, Component: ServerResponseChapter },
  { id: "html-parse", title: "HTML 解析与 DOM", narrations: htmlParseNarrations, Component: HtmlParseChapter },
  { id: "css-render", title: "CSS 与渲染树", narrations: cssRenderNarrations, Component: CssRenderChapter },
  { id: "layout-paint", title: "布局·绘制·合成", narrations: layoutPaintNarrations, Component: LayoutPaintChapter },
  { id: "javascript", title: "脚本与事件循环", narrations: javascriptNarrations, Component: JavascriptChapter },
  { id: "subresources", title: "子资源与缓存", narrations: subresourcesNarrations, Component: SubresourcesChapter },
  { id: "browser-arch", title: "浏览器进程架构", narrations: browserArchNarrations, Component: BrowserArchChapter },
  { id: "pipeline", title: "完整链路串讲", narrations: pipelineNarrations, Component: PipelineChapter },
  { id: "closing", title: "优化要点与结语", narrations: closingNarrations, Component: ClosingChapter },
];
