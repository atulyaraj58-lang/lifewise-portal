/**
 * Module 7 — Education & Skill System
 * College Classes, Skill Labs, & Practical Certifications.
 */

const COURSES = [
  { id: "fin_lit", title: "Personal Finance & Indian Taxation", fee: 500, skillGain: 1, hours: 2 },
  { id: "comm_pro", title: "Communication, Resume & Interview Prep", fee: 600, skillGain: 1, hours: 2 },
  { id: "tech_data", title: "Applied Coding & Data Systems", fee: 1200, skillGain: 2, hours: 3 },
  { id: "biz_ops", title: "Entrepreneurship, Udyam & Cash Flow", fee: 1000, skillGain: 1, hours: 2 },
];

export function createEducationSystem() {
  const state = {
    skillLevel: 1,
    completedCourses: [],
    studyPoints: 0,
  };

  function attendCourse(courseId, day, finance, health, weather) {
    const c = COURSES.find((x) => x.id === courseId);
    if (!c) return { ok: false, msg: "Course not found." };
    if (health.state.energy < 18) return { ok: false, msg: "Too tired to concentrate. Rest or eat first." };
    const pay = finance.paySmart(day, `Course: ${c.title}`, c.fee);
    if (!pay.ok) return pay;

    health.state.energy = Math.max(0, health.state.energy - 14);
    state.studyPoints += 1;
    state.skillLevel += c.skillGain;
    if (!state.completedCourses.includes(c.id)) state.completedCourses.push(c.id);
    weather.advanceHours(c.hours);
    return {
      ok: true,
      msg: `Completed "${c.title}"! Skill Level is now ${state.skillLevel}.`,
    };
  }

  function selfStudy(health, career, weather) {
    if (health.state.energy < 15) return { ok: false, msg: "Too tired to study." };
    health.state.energy = Math.max(0, health.state.energy - 12);
    state.studyPoints += 1;
    if (state.studyPoints % 2 === 0) state.skillLevel += 1;
    career.state.resumeStrength = Math.min(100, career.state.resumeStrength + 6);
    weather.advanceHours(1.5);
    return {
      ok: true,
      msg: `Focused study complete! Skill Level ${state.skillLevel}, Resume Strength ${career.state.resumeStrength}%.`,
    };
  }

  return {
    state,
    courses: COURSES,
    attendCourse,
    selfStudy,
    serialize: () => JSON.parse(JSON.stringify(state)),
    restore: (saved) => {
      if (saved && typeof saved === "object") Object.assign(state, saved);
    },
  };
}
