import React from 'react';
import { Hero } from '../types/game';
import { HeroPortrait } from './HeroPortraits';

interface BriefingModalProps {
  heroes: Hero[];
  onStartMission: () => void;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({ heroes, onStartMission }) => {
  return (
    <div className="absolute inset-0 z-30 bg-[#140B08]/94 backdrop-blur-md flex flex-col justify-between p-4 overflow-y-auto">
      <div className="max-w-md mx-auto w-full flex flex-col gap-4 my-auto py-2">
        {/* Header / Title */}
        <div className="border-b border-[#F4A261]/25 pb-3">
          <div className="text-xs font-semibold text-[#F4A261] mb-1">
            المهمة الأولى · بلدة الحافة وقت الغروب
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#FDF0D5] leading-snug">
            فريق الأمامير: استرداد الدهب
          </h1>
          <p className="text-sm text-[#FDF0D5]/80 mt-2 leading-relaxed">
            عصابة «عتريس» سرقت خزنة البلدة وخبتها في المقر الشمالي. اتسلّل بفريق الأمامير وسط الظلال والشجر، عطّل الحراس من غير ما تفتح عليك نار، افتح الخزنة، واهرب بالكل لبوابة الخروج.
          </p>
        </div>

        {/* Squad Roster */}
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-[#E9C46A]">أبطال فريق الأمامير</h2>
          <div className="grid grid-cols-1 gap-2">
            {heroes.map((h) => (
              <div
                key={h.id}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-[#24140E] border border-[#F4A261]/20"
              >
                <HeroPortrait heroId={h.id} className="w-12 h-12 rounded-xl shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#FDF0D5]">
                    <span>{h.nameAr}</span>
                    <span className="text-xs font-normal text-[#F4A261]">· {h.titleAr}</span>
                  </div>
                  <p className="text-xs text-[#FDF0D5]/75 mt-0.5 leading-snug">
                    {h.abilities.map((a) => `${a.nameAr}: ${a.descriptionAr}`).join(' ')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Touch & PC Controls Guide */}
        <div className="p-3 rounded-xl bg-[#1F120D] border border-[#F4A261]/15 text-xs text-[#FDF0D5]/80 leading-relaxed space-y-1.5">
          <div className="font-bold text-[#FDF0D5]">طريقة اللعب</div>
          <div>
            <span className="font-semibold text-[#F4A261]">بالموبايل:</span> اضغط على البطل لاختياره، وعلى الخريطة للحركة (ضغطة مطوّلة للجري)، واسحب لتحريك الكاميرا. استخدم «الكل» أو «تحديد متعدد» لتحريك الفريق معاً.
          </div>
          <div>
            <span className="font-semibold text-[#E9C46A]">بالكمبيوتر:</span> كليك شمال للاختيار والحركة، اسحب مربع تحديد بالماوس أو Shift/Ctrl+كليك للتحديد المتعدد، دبل كليك أو A / Ctrl+A لتحديد الكل، Esc لإلغاء التحديد المتعدد، كليك يمين للأمر السريع، سحب باليمين/العجلة أو WASD والأسهم أو حواف الشاشة للتحريك، عجلة الماوس للزوم، ١–٥ للأبطال، Q لرمية السكين وE للكمة وF للسكين الصامت، وSpace للتخطيط التكتيكي.
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={onStartMission}
          className="w-full min-h-[50px] rounded-xl bg-[#E76F51] hover:bg-[#F4A261] text-[#140B08] font-display font-extrabold text-base shadow-lg active:scale-[0.98] transition-all"
        >
          ابدأ المهمة
        </button>
      </div>
    </div>
  );
};
