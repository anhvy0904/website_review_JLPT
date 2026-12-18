import type { LearningQuizItem } from '../components/LearningQuizPlayer';

type Module = 'verb-forms' | 'keigo';
type Drill = [string, string, string, [string, string, string, string], number, string];
const drills: Record<Module, Drill[]> = {
  'verb-forms': [
    ['ta', 'この小説を一度＿＿＿ことがあります。', 'Tôi đã từng đọc cuốn tiểu thuyết này một lần.',
      ['読む', '読んで', '読んだ', '読もう'], 3, 'Kinh nghiệm trong quá khứ dùng Vたことがある. 読む đổi đuôi む thành んだ.'],
    ['nai', 'ここでは写真を＿＿＿でください。', 'Xin đừng chụp ảnh ở đây.',
      ['撮らない', '撮りない', '撮って', '撮る'], 1, 'Mẫu ないでください dùng thể phủ định ngắn. 撮る thuộc nhóm I nên đổi る thành らない.'],
    ['dictionary', '毎晩、＿＿＿前に歯を磨きます。', 'Tối nào tôi cũng đánh răng trước khi đi ngủ.',
      ['寝た', '寝よう', '寝て', '寝る'], 4, 'Động từ đứng trước 前に ở dạng từ điển. 寝る前に nghĩa là trước khi đi ngủ.'],
    ['volitional', '「明日の朝、駅で＿＿＿よ」「うん、そうしよう。」', 'Sáng mai mình gặp nhau ở ga nhé. Ừ, nhất trí.',
      ['会える', '会おう', '会った', '会えば'], 2, 'Lời rủ thân mật dùng thể ý chí. 会う chuyển thành 会おう（あおう）.'],
    ['imperative', '監督が選手に「最後まで＿＿＿！」と命令した。', 'Huấn luyện viên ra lệnh cho vận động viên chạy đến cùng.',
      ['走ろう', '走るな', '走れ', '走れば'], 3, '走る thuộc nhóm I. Thể mệnh lệnh là 走れ（はしれ）, còn 走るな là cấm chạy.'],
    ['prohibitive', '「危ない！そこに＿＿＿！」', 'Nguy hiểm! Đừng vào đó!',
      ['入るな', '入れ', '入ろう', '入った'], 1, 'Lời cấm trực tiếp dùng động từ dạng từ điển đi với な. 入るな đọc là はいるな.'],
    ['passive', '弟に大切なカメラを＿＿＿、とても困りました。', 'Tôi rất khổ sở vì bị em trai làm hỏng chiếc máy ảnh quý.',
      ['壊して', '壊させて', '壊れて', '壊されて'], 4, 'Người chịu ảnh hưởng làm chủ đề, người gây ra hành động đi với に. 壊す chuyển sang bị động là 壊される rồi nối bằng て.'],
    ['causative', '母は弟に自分の部屋を＿＿＿。', 'Mẹ bắt em trai tôi tự dọn phòng mình.',
      ['掃除しました', '掃除させました', '掃除されました', '掃除できました'], 2, 'Người được yêu cầu làm việc đi với に. Thể sai khiến của 掃除する là 掃除させる.'],
  ],
  keigo: [
    ['teineigo', '初対面の人に丁寧に話します。「私は毎朝七時に＿＿＿。」', 'Bạn nói lịch sự với người mới gặp rằng sáng nào mình cũng dậy lúc bảy giờ.',
      ['起きる', '起きろ', '起きます', '起きよう'], 3, '丁寧語 dùng đuôi ます để nói lịch sự với người nghe. 起きる bỏ る rồi thêm ます.'],
  ],
};

function revise(q: LearningQuizItem): LearningQuizItem {
  const replaceOption = (id: string, text: string) => q.options.map(o => o.id === id ? { ...o, text } : o);
  switch (q.id) {
    case 'q-verb-001': return { ...q, promptVi: 'Xin lỗi, cho tôi mượn cây bút đó một chút nhé.',
      distractorReasonsVi: { ...q.distractorReasonsVi, '2': '貸す kết thúc bằng す. Dạng って thường gặp ở động từ nhóm I đuôi う, つ, る và ngoại lệ 行く.' } };
    case 'q-verb-003': return { ...q, promptJa: '田中さんは刺身が＿＿＿でしょうか。',
      promptVi: 'Liệu anh Tanaka có ăn được sashimi không? Chọn thể khả năng chuẩn trong văn viết.',
      options: replaceOption('3', '食べる (たべる)') };
    case 'q-verb-005': return { ...q, promptJa: '私は先生に命じられ、みんなの前で失敗の理由を無理に＿＿＿。',
      promptVi: 'Thầy bắt tôi phải nói trước cả lớp về lý do mình thất bại.' };
    case 'q-keigo-001': return { ...q, topicId: 'kenjougo', promptVi: 'Thưa quý khách, để tôi xách hành lý giúp ạ.' };
    case 'q-keigo-002': return { ...q, promptJa: '（取引先からの電話で）申し訳ございません。山田はただいま席を＿＿＿。',
      promptVi: 'Khi đối tác gọi đến, bạn trả lời rằng anh Yamada bên công ty mình hiện không có ở bàn làm việc.' };
    case 'q-keigo-003': return { ...q, options: replaceOption('2', '拝見しました'),
      explanationVi: 'Người xem là học trò. Dùng khiêm nhường ngữ 拝見する của 見る, chia quá khứ lịch sự thành 拝見しました.' };
    default: return q;
  }
}

export function reviewGrammar(module: Module, source: LearningQuizItem[]): LearningQuizItem[] {
  const extra = drills[module].map(([topic, promptJa, promptVi, answers, number, explanationVi]) => ({
    id: 'practice-' + module + '-' + topic,
    ...(module === 'keigo' ? { topicId: topic } : { formId: topic }),
    promptJa, promptVi, explanationVi, correctOptionId: String(number),
    options: answers.map((text, i) => ({ id: String(i + 1), text })),
  }));
  return [...source.map(revise), ...extra];
}
