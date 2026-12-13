import type { WritingPrompt } from '../types';

const RAW_WRITING_PROMPTS: Omit<WritingPrompt, 'dateKey' | 'searchText'>[] = [
  {
    id: 't2-tech-remote',
    task: 'Task 2',
    category: 'Opinion · Technology',
    title: 'Remote Work & Work-Life Balance',
    targetWords: 250,
    defaultMinutes: 40,
    question:
      'Many companies now allow employees to work remotely from home rather than commuting to an office. Do the advantages of this trend outweigh the disadvantages?',
    quickPhrases: [
      'From a broader perspective,',
      'Admittedly, one notable drawback is that',
      'Nevertheless, the long-term merits far outweigh',
      'In light of these considerations,',
    ],
    outline: [
      {
        stage: '01 · Introduction',
        tip: 'Paraphrase the prompt and state a clear thesis (advantages outweigh disadvantages).',
      },
      {
        stage: '02 · Body Paragraph 1 (Drawback)',
        tip: 'Acknowledge social isolation and blurred boundaries between home and work life.',
      },
      {
        stage: '03 · Body Paragraph 2 (Core Benefits)',
        tip: 'Highlight time saved from commuting, higher autonomy, and lower operational overhead.',
      },
      {
        stage: '04 · Conclusion',
        tip: 'Restate your stance and offer a concise forward-looking remark.',
      },
    ],
    lexis: [
      { phrase: 'eliminate daily commuting', meaning: 'loại bỏ việc đi lại hằng ngày' },
      { phrase: 'foster greater autonomy', meaning: 'thúc đẩy tính tự chủ cao hơn' },
      { phrase: 'blur personal boundaries', meaning: 'làm mờ ranh giới cá nhân' },
      { phrase: 'profound sense of isolation', meaning: 'cảm giác cô lập sâu sắc' },
    ],
    modelParagraphs: [
      'The shift toward **remote working** has transformed modern corporate culture, enabling staff to perform their duties outside traditional office spaces. Although this model introduces certain interpersonal challenges, I firmly believe that its practical benefits **far outweigh** the drawbacks.',
      'Admittedly, working exclusively from home can **blur personal boundaries** and create a **profound sense of isolation**. Without face-to-face interaction, spontaneous collaboration may suffer, and junior employees might find it harder to receive timely mentorship.',
      'Nevertheless, the advantages for both workers and employers are compelling. First, telecommuting helps **eliminate daily commuting**, freeing up hours that can be reinvested in family life or personal well-being. Second, flexible environments **foster greater autonomy**, which consistently translates into higher focus and productivity.',
      'In conclusion, while remote arrangements require deliberate effort to sustain team cohesion, the gains in time efficiency, flexibility, and workplace satisfaction make this shift overwhelmingly beneficial.',
    ],
  },
  {
    id: 't2-env-policy',
    task: 'Task 2',
    category: 'Discussion · Environment',
    title: 'Individual Action vs. Government Policy',
    targetWords: 250,
    defaultMinutes: 40,
    question:
      'Some people think environmental problems are too big for individuals to solve, while others believe individual actions still matter. Discuss both views and give your own opinion.',
    quickPhrases: [
      'On the one hand, proponents argue that',
      'On the other hand, grassroots habits',
      'Taking both perspectives into account,',
      'Ultimately, systemic legislation must be paired with',
    ],
    outline: [
      {
        stage: '01 · Introduction',
        tip: 'Present both viewpoints neutrally and preview your balanced opinion.',
      },
      {
        stage: '02 · View 1 (Government & Industry)',
        tip: 'Explain why industrial emissions and energy grids require binding state regulation.',
      },
      {
        stage: '03 · View 2 (Individual Impact)',
        tip: 'Show how consumer demand, recycling, and voting drive corporate accountability.',
      },
      {
        stage: '04 · Conclusion',
        tip: 'Synthesize both roles: top-down policy + bottom-up behavioral change.',
      },
    ],
    lexis: [
      { phrase: 'binding environmental legislation', meaning: 'luật môi trường có tính ràng buộc' },
      { phrase: 'curb carbon emissions', meaning: 'kiềm chế lượng khí thải carbon' },
      { phrase: 'collective consumer pressure', meaning: 'áp lực tập thể từ người tiêu dùng' },
      { phrase: 'catalyse sustainable practices', meaning: 'thúc đẩy các thói quen bền vững' },
    ],
    modelParagraphs: [
      'Addressing climate degradation has sparked debate over whether meaningful progress depends primarily on state intervention or personal responsibility. While top-down regulation is indispensable, I contend that **collective consumer pressure** plays an equally vital supporting role.',
      'On the one hand, governments possess the legal authority to **curb carbon emissions** at scale. Through **binding environmental legislation**, carbon pricing, and subsidies for clean energy, authorities can compel heavy industries to adopt greener technologies far faster than voluntary efforts ever could.',
      'On the other hand, individual choices gradually **catalyse sustainable practices** across markets. When millions of citizens reduce single-use plastics, choose public transit, and favor ethical brands, corporations are financially incentivized to reform their supply chains.',
      'In conclusion, neither governments nor citizens can tackle ecological crises in isolation; lasting progress requires strict public policy reinforced by conscious everyday habits.',
    ],
  },
  {
    id: 't2-urban-housing',
    task: 'Task 2',
    category: 'Problem & Solution · Cities',
    title: 'Urban Overcrowding & Living Costs',
    targetWords: 250,
    defaultMinutes: 40,
    question:
      'Rapid urbanisation has led to severe overcrowding and soaring housing costs in major cities. What are the main causes of this issue, and what measures can governments take?',
    quickPhrases: [
      'A primary driver of this phenomenon is',
      'To alleviate this mounting pressure,',
      'Another viable measure would be to',
      'By decentralising economic opportunities,',
    ],
    outline: [
      {
        stage: '01 · Introduction',
        tip: 'Paraphrase urban overcrowding & rising housing costs; outline causes and solutions.',
      },
      {
        stage: '02 · Causes',
        tip: 'Concentration of jobs/universities in megacities + limited land supply.',
      },
      {
        stage: '03 · Solutions',
        tip: 'Develop satellite towns, high-speed transit, and affordable public housing.',
      },
      {
        stage: '04 · Conclusion',
        tip: 'Summarize key causes and feasible policy interventions.',
      },
    ],
    lexis: [
      { phrase: 'disproportionate concentration of jobs', meaning: 'sự tập trung việc làm mất cân đối' },
      { phrase: 'alleviate housing shortages', meaning: 'giảm bớt tình trạng thiếu nhà ở' },
      { phrase: 'invest in satellite cities', meaning: 'đầu tư vào các đô thị vệ tinh' },
      { phrase: 'escalating cost of living', meaning: 'chi phí sinh hoạt leo thang' },
    ],
    modelParagraphs: [
      'Major metropolitan centres worldwide are grappling with congestion and an **escalating cost of living**. This trend stems largely from centralised economic growth, yet it can be mitigated through strategic urban planning.',
      'The foremost cause is a **disproportionate concentration of jobs**, higher education, and healthcare within capital cities. As young professionals migrate inward in search of upward mobility, housing demand rapidly outpaces available land.',
      'To **alleviate housing shortages**, governments should **invest in satellite cities** connected by reliable high-speed rail. Offering tax incentives to firms that relocate outside congested cores will naturally redistribute population density alongside expanded social housing.',
      'In summary, decentralising employment hubs and upgrading regional transit offer practical pathways toward more liveable and affordable cities.',
    ],
  },
  {
    id: 't1-line-energy',
    task: 'Task 1',
    category: 'Line Graph · Energy',
    title: 'Renewable Energy Share (2000–2025)',
    targetWords: 150,
    defaultMinutes: 20,
    question:
      'The line graph compares the percentage of electricity generated from solar, wind, and hydroelectric sources in three European countries between 2000 and 2025.',
    quickPhrases: [
      'Overall, it is clear that',
      'experienced a marked upward trajectory',
      'By contrast, hydroelectric output remained',
      'reached a peak of approximately',
    ],
    outline: [
      {
        stage: '01 · Introduction',
        tip: 'Paraphrase what the line graph shows (sources, countries, timeframe).',
      },
      {
        stage: '02 · Overview',
        tip: 'Highlight overall upward trend in wind & solar; stability in hydro.',
      },
      {
        stage: '03 · Body 1 (Wind & Solar)',
        tip: 'Compare starting figures in 2000 and sharp growth after 2010.',
      },
      {
        stage: '04 · Body 2 (Hydro & Crossings)',
        tip: 'Report steady hydro plateau and where solar overtook other sources.',
      },
    ],
    lexis: [
      { phrase: 'marked upward trajectory', meaning: 'quỹ đạo tăng trưởng rõ rệt' },
      { phrase: 'remained relatively plateaued', meaning: 'duy trì khá đi ngang' },
      { phrase: 'overtook its counterparts', meaning: 'vượt qua các nguồn tương ứng khác' },
      { phrase: 'accounted for just over', meaning: 'chiếm nhỉnh hơn một chút' },
    ],
    modelParagraphs: [
      'The line graph illustrates the proportion of electricity produced via solar, wind, and hydroelectric power across three European nations from 2000 to 2025.',
      'Overall, wind and solar generation followed a **marked upward trajectory** over the 25-year period, whereas hydroelectric output **remained relatively plateaued** despite starting as the dominant source.',
      'In 2000, solar power **accounted for just over** 2% of total electricity, before surging steadily after 2012 to reach nearly 28% by 2025. Wind energy exhibited a similar pattern, climbing from 6% to roughly 34%, where it **overtook its counterparts**.',
      'Meanwhile, hydroelectricity hovered consistently between 20% and 24% throughout the timeframe, experiencing only minor seasonal fluctuations.',
    ],
  },
  {
    id: 't1-bar-transport',
    task: 'Task 1',
    category: 'Bar Chart · Commuting',
    title: 'Commuter Transport Modes by Age',
    targetWords: 150,
    defaultMinutes: 20,
    question:
      'The bar chart shows the percentage of commuters using cars, buses, bicycles, and trains across four age groups in a major city in 2024.',
    quickPhrases: [
      'As can be seen from the chart,',
      'was the predominant mode among',
      'Conversely, cycling was noticeably',
      'A similar disparity is evident in',
    ],
    outline: [
      {
        stage: '01 · Introduction',
        tip: 'Restate the chart topic: four transport modes across four age brackets in 2024.',
      },
      {
        stage: '02 · Overview',
        tip: 'Cars dominated middle-aged groups; public transit & cycling led among younger adults.',
      },
      {
        stage: '03 · Body 1 (18–25 & 26–40)',
        tip: 'Detail higher train, bus, and cycling shares among younger commuters.',
      },
      {
        stage: '04 · Body 2 (41–55 & 56+)',
        tip: 'Contrast heavy car reliance with sharp decline in bicycle usage.',
      },
    ],
    lexis: [
      { phrase: 'predominant mode of transport', meaning: 'phương tiện di chuyển chủ đạo' },
      { phrase: 'exhibited a steady decline', meaning: 'cho thấy sự sụt giảm đều đặn' },
      { phrase: 'nearly double the figure for', meaning: 'gần gấp đôi con số của' },
      { phrase: 'public transit reliance', meaning: 'sự phụ thuộc vào giao thông công cộng' },
    ],
    modelParagraphs: [
      'The bar chart compares the proportions of urban commuters travelling by car, bus, bicycle, and train across four age demographics in 2024.',
      'Overall, private cars were the **predominant mode of transport** for commuters aged over 40, while younger adults showed significantly stronger **public transit reliance** and cycling participation.',
      'Among 18-to-25-year-olds, buses and trains together represented roughly 65% of journeys, and cycling stood at 18% — **nearly double the figure for** those aged 41–55. Car usage was lowest in this youngest bracket at only 17%.',
      'By contrast, car dependency peaked at 62% among commuters aged 41–55, while bicycle commuting **exhibited a steady decline** with age, falling to just 4% in the 56+ group.',
    ],
  },
  {
    id: 't1-process-glass',
    task: 'Task 1',
    category: 'Process · Recycling',
    title: 'Glass Bottle Recycling Process',
    targetWords: 150,
    defaultMinutes: 20,
    question:
      'The diagram illustrates the stages involved in collecting, cleaning, melting, and remanufacturing used glass bottles into new containers.',
    quickPhrases: [
      'Overall, the circular process comprises',
      'At the initial stage,',
      'Subsequently, the crushed cullet is',
      'Finally, the newly moulded bottles are',
    ],
    outline: [
      {
        stage: '01 · Introduction',
        tip: 'Describe the diagram: circular process of recycling used glass into new bottles.',
      },
      {
        stage: '02 · Overview',
        tip: 'Mention the total number of main stages and that it forms a closed loop.',
      },
      {
        stage: '03 · Body 1 (Collection & Crushing)',
        tip: 'Use passive voice for sorting by colour, washing, and crushing into cullet.',
      },
      {
        stage: '04 · Body 2 (Melting & Distribution)',
        tip: 'Describe high-temperature furnace melting, moulding, and retail delivery.',
      },
    ],
    lexis: [
      { phrase: 'closed-loop recycling cycle', meaning: 'chu trình tái chế khép kín' },
      { phrase: 'sorted according to colour', meaning: 'được phân loại theo màu sắc' },
      { phrase: 'subjected to intense heat', meaning: 'chịu tác động của nhiệt độ cao' },
      { phrase: 'reintroduced into retail', meaning: 'được đưa trở lại hệ thống bán lẻ' },
    ],
    modelParagraphs: [
      'The diagram outlines the sequential stages by which discarded glass bottles are collected, processed, and transformed into new packaging.',
      'Overall, this **closed-loop recycling cycle** consists of six primary steps, progressing from consumer collection and colour sorting to high-temperature remoulding.',
      'Initially, used bottles are deposited at recycling banks, transported to a treatment plant, and **sorted according to colour** (clear, green, or brown). They are then thoroughly washed to remove impurities before being crushed into small fragments known as cullet.',
      'Subsequently, the cullet is **subjected to intense heat** inside a furnace until molten, poured into moulds to form new bottles, and finally **reintroduced into retail** shelves for consumer reuse.',
    ],
  },
];

export const WRITING_PROMPTS: WritingPrompt[] = RAW_WRITING_PROMPTS.map((p) => ({
  ...p,
  dateKey: p.id,
  searchText: [p.title, p.category, p.task, p.question, p.lexis.map((l) => l.phrase).join(' ')]
    .join(' ')
    .toLowerCase(),
}));
