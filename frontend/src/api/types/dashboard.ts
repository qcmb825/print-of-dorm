import type { ApiEnvelope } from './common'
import type { OrderStatus } from './order'

export interface DashboardStats extends ApiEnvelope {
  users: {
    total: number
    active: number
    disabled: number
    new_7d: number
    by_role: Record<string, number>
  }
  orders: {
    total: number
    claimed: number
    unclaimed: number
    /** 此刻停在「待计费」的单量 */
    unpriced: number
    /** 已计费单的金额合计（元）。不管有没有取件 —— 它是「累计计费」，不是「已收账」 */
    revenue: number
    by_status: Record<string, number>
    by_color: Record<string, number>
    by_duplex: Record<string, number>
  }
  daily: { date: string; count: number }[]
  top_claimers: { nickname: string; count: number }[]
}

/** 服务数据（学生端「服务数据」页）。字段名逐个对应 routes/orders.py 的 api_board。
 *
 *  别拿 DashboardStats 来复用：这条响应里**刻意没有金额**（revenue 只在管理端那份里），
 *  复用了类型就等于给前端开了个「顺手也把金额画出来」的口子。
 *  两边的字段名也确实不一样（这边是 mine / queue / boards，那边是 users / orders），
 *  而且管理端那份**保留**了 daily 与 orders.unclaimed，这边没有 —— 同一个数在业主的看板上
 *  是本职，发给登录学生就是经营数据外泄，所以这两份类型不能互相顶上。 */
export interface ServiceBoard extends ApiEnvelope {
  /** 我自己的概览。**刻意不含站点规模**（总单数 / 近 7 天 / 账号数）：
   *  那些是经营数据，后端 SQL 里就没查 —— 不是这里少一个字段，
   *  而是响应体里根本没有，网络面板里也看不到。 */
  mine: {
    /** 我的累计单数。跟累计榜上「你共 N 单」是同一个数（后端同源取的） */
    total: number
    /** 进行中：待计费 / 待打印 / 打印中。刚提交完在等报价的也算 */
    active: number
    /** 我还没取的件数（状态「可取件」） */
    ready: number
    /** 我在累计榜上的名次。**没下过单时后端也返回 1**，页面必须先判 total */
    rank: number
    /** 累计榜上一共有多少人上榜 */
    ranked: number
  }
  queue: {
    /** 排队里各档各剩多少单，**按流程先后排好序的数组**（后端给全 4 档，没单的是 0）。
     *
     *  为什么是数组不是 `{ 状态: 数量 }`：Flask 的 JSON 序列化默认对键排序
     *  （`app.json.sort_keys`，Flask 2.3+ 起默认 True），字典里在 config 中按流程
     *  摆好的顺序，发出去会变成「可取件 / 待打印 / 待计费 / 打印中」这种字面顺序。
     *  排队这一行要的正是顺序，而 JSON 对象的键顺序规范上不作数，只能交给数组。
     *
     *  **没有「已取件」**：它已经出队，而且那是个累计数、属站点规模，
     *  后端压根没往响应里放。所以这里也不是 `OrderStatus[]` ——
     *  类型上就摆明「后端给什么画什么」，界面上那句「按后端给的顺序画」才是真的。
     *
     *  **原先这里还有一个 `unclaimed`（全站还没人接的单数）**，已随站点规模一起撤回：
     *  它不是「哪一档堵住了」，而是站点总量，与上面四个数相加其实重叠。
     *  现在后端不查也不发，所以类型里也没有 —— 这一条不是「界面不画」。 */
    statuses: { status: OrderStatus; count: number }[]
  }
  /** 两个榜（近 30 天 / 累计）一次性都给，切换不再发请求：
   *  两个查询都小，而切一下就要转圈的样子更像是页面卡住了。
   *
   *  这里原先还有 `daily`（近 14 天**全站**单量），已随站点规模一起撤回：
   *  那条 SQL 里没有 user_id 条件，画的是所有人在干什么，属业主的经营数据。
   *  要看自己的趋势得另开按 user_id 过滤的口径，不能把全站的数顺手发出去。 */
  boards: Board[]
}

export interface Board {
  key: 'recent' | 'all'
  label: string
  /** 榜上的英文小注，跟别的页面一样当装饰用 */
  hint: string
  /** 前 10 名。名次已经排好，`rank` 直接用，前端不要再自己按数组下标算 ——
   *  后端并列时的排序规则（同单数按最近下单）在这里是看不出来的。 */
  top: BoardEntry[]
  /** 我在这张榜上的位置。没下过单时 count 是 0、rank 是 1，不是 null */
  me: { count: number; rank: number; ranked: number }
}

export interface BoardEntry {
  rank: number
  /** 别人的昵称已由**服务端**打码（张*三），只有 is_me 那行是完整的 ——
   *  之所以不在前端打码：前端能拿到的东西，网络面板里也拿得到。 */
  nickname: string
  count: number
  is_me: boolean
}
