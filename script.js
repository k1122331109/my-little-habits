
/* =========================
   IndexedDB 資料庫
========================= */

const DB_NAME = "MyLittleHabitsDB";
const DB_VERSION = 1;

let db;

function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const database = event.target.result;

            if (!database.objectStoreNames.contains("habits")) {
                database.createObjectStore("habits", {
                    keyPath: "id"
                });
            }
        };

        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };

        request.onerror = () => reject(request.error);
    });
}

function getAllHabits() {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("habits", "readonly");
        const store = transaction.objectStore("habits");
        const request = store.getAll();

        request.onsuccess = () => {
            // 舊版的 goal 自動轉為 weeklyGoal
            const habits = request.result.map(habit => ({
                ...habit,
                weeklyGoal: habit.weeklyGoal ?? habit.goal ?? 1,
                completedDates: Array.isArray(habit.completedDates)
                    ? habit.completedDates
                    : []
            }));

            resolve(habits);
        };

        request.onerror = () => reject(request.error);
    });
}

function saveHabit(habit) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("habits", "readwrite");
        const store = transaction.objectStore("habits");

        const weeklyGoal = habit.weeklyGoal ?? habit.goal ?? 1;

        const updatedHabit = {
            ...habit,
            weeklyGoal,
            // 保留舊欄位，確保舊資料相容
            goal: weeklyGoal,
            completedDates: Array.isArray(habit.completedDates)
                ? habit.completedDates
                : []
        };

        const request = store.put(updatedHabit);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function deleteHabit(id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("habits", "readwrite");
        const store = transaction.objectStore("habits");
        const request = store.delete(id);

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function replaceAllHabits(habits) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction("habits", "readwrite");
        const store = transaction.objectStore("habits");

        store.clear();

        habits.forEach(habit => {
            const weeklyGoal = habit.weeklyGoal ?? habit.goal ?? 1;

            store.put({
                ...habit,
                weeklyGoal,
                goal: weeklyGoal,
                completedDates: Array.isArray(habit.completedDates)
                    ? habit.completedDates
                    : []
            });
        });

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}


/* =========================
   日期工具
   每週從星期日開始
========================= */

function getToday() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function parseLocalDate(dateString) {
    const [year, month, day] = dateString.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function formatDate(dateString) {
    const [year, month, day] = dateString.split("-");
    return `${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
}

function toDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// 找出該日期所在週的星期日
function getWeekStart(dateString) {
    const date = parseLocalDate(dateString);
    date.setDate(date.getDate() - date.getDay());

    return toDateString(date);
}

// 計算某個習慣在指定週期內完成幾次
function getWeeklyCount(habit, dateString) {
    const weekStart = parseLocalDate(getWeekStart(dateString));

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    return (habit.completedDates || []).filter(date => {
        const completedDate = parseLocalDate(date);

        return completedDate >= weekStart &&
            completedDate <= weekEnd;
    }).length;
}

function showTodayDate() {
    const date = new Date();

    document.getElementById("todayDate").textContent =
        `${date.getFullYear()} / ${String(date.getMonth() + 1).padStart(2, "0")} / ${String(date.getDate()).padStart(2, "0")}`;

    document.getElementById("todayWeekday").textContent =
        date.toLocaleDateString("zh-TW", {
            weekday: "long"
        });
}


/* =========================
   預設習慣
========================= */

async function createDefaultHabits() {
    const habits = await getAllHabits();

    if (habits.length > 0) return;

    const defaults = [
        {
            id: crypto.randomUUID(),
            name: "運動",
            weeklyGoal: 3,
            goal: 3,
            iconShape: "circle",
            iconColor: "#A8B5A0",
            completedDates: []
        },
        {
            id: crypto.randomUUID(),
            name: "韓文學習",
            weeklyGoal: 5,
            goal: 5,
            iconShape: "square",
            iconColor: "#A6B5BD",
            completedDates: []
        },
        {
            id: crypto.randomUUID(),
            name: "閱讀",
            weeklyGoal: 4,
            goal: 4,
            iconShape: "triangle",
            iconColor: "#C5A6A0",
            completedDates: []
        },
        {
            id: crypto.randomUUID(),
            name: "藥學進修",
            weeklyGoal: 3,
            goal: 3,
            iconShape: "diamond",
            iconColor: "#B4ABC1",
            completedDates: []
        }
    ];

    for (const habit of defaults) {
        await saveHabit(habit);
    }
}


/* =========================
   習慣卡片
========================= */

function createHabitCard(habit, showDelete = false, date = getToday()) {
    const completedDates = habit.completedDates || [];
    const completed = completedDates.includes(date);
    const weeklyGoal = habit.weeklyGoal ?? habit.goal ?? 1;
    const weeklyCount = getWeeklyCount(habit, date);

    const card = document.createElement("div");

    card.className = `habit-card ${completed ? "is-completed" : ""}`;

    const icon = document.createElement("span");

    icon.className =
        `habit-icon shape-${habit.iconShape || "circle"}`;

    icon.style.backgroundColor =
        habit.iconColor || "#A8B5A0";

    const info = document.createElement("div");
    info.className = "habit-info";

    const name = document.createElement("h4");
    name.textContent = habit.name;

    const description = document.createElement("p");

    description.textContent =
        `本週 ${weeklyCount} / ${weeklyGoal} 次`;

    info.append(name, description);

    card.append(icon, info);

    if (showDelete) {
        const manage = document.createElement("div");
        manage.className = "habit-manage";

        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-button";
        deleteButton.textContent = "刪除";

        deleteButton.addEventListener("click", async () => {
            const confirmed = confirm(
                `確定要刪除「${habit.name}」嗎？`
            );

            if (!confirmed) return;

            await deleteHabit(habit.id);
            await renderAll();
        });

        manage.append(deleteButton);
        card.append(manage);

    } else {
        const checkButton = document.createElement("button");

        checkButton.className =
            `habit-check ${completed ? "completed" : ""}`;

        checkButton.textContent = completed ? "✓" : "";

        checkButton.setAttribute(
            "aria-label",
            completed ? "取消今日打卡" : "完成今日打卡"
        );

        checkButton.addEventListener("click", async () => {
            const updated = {
                ...habit,
                completedDates: [...completedDates]
            };

            if (completed) {
                updated.completedDates =
                    updated.completedDates.filter(item => item !== date);
            } else {
                updated.completedDates.push(date);
            }

            await saveHabit(updated);
            await renderAll();
        });

        card.append(checkButton);
    }

    return card;
}

function renderHabitList(
    container,
    habits,
    showDelete = false,
    date = getToday()
) {
    container.innerHTML = "";

    if (habits.length === 0) {
        const empty = document.createElement("p");

        empty.className = "empty-message";
        empty.textContent = "目前還沒有習慣，新增一個小目標吧！";

        container.append(empty);
        return;
    }

    habits.forEach(habit => {
        container.append(
            createHabitCard(habit, showDelete, date)
        );
    });
}


/* =========================
   首頁
========================= */

async function renderHome() {
    const habits = await getAllHabits();
    const today = getToday();

    renderHabitList(
        document.getElementById("homeHabitList"),
        habits,
        false,
        today
    );

    const completedCount = habits.filter(habit =>
        (habit.completedDates || []).includes(today)
    ).length;

    const rate = habits.length === 0
        ? 0
        : Math.round(completedCount / habits.length * 100);

    document.getElementById("progressText").textContent =
        `${rate}%`;

    document.getElementById("progressFill").style.width =
        `${rate}%`;

    document.getElementById("progressDescription").textContent =
        habits.length === 0
            ? "新增一個習慣，開始今天的紀錄吧！"
            : `今天已完成 ${completedCount} / ${habits.length} 項習慣`;
}


/* =========================
   新增習慣
========================= */

async function renderHabitsPage() {
    const habits = await getAllHabits();

    renderHabitList(
        document.getElementById("allHabitList"),
        habits,
        true
    );
}

document.getElementById("habitForm").addEventListener(
    "submit",
    async (event) => {
        event.preventDefault();

        const name =
            document.getElementById("habitName").value.trim();

        const weeklyGoal =
            Number(document.getElementById("habitGoal").value);

        const shape =
            document.getElementById("habitShape").value;

        const color =
            document.getElementById("habitColor").value;

        if (
            !name ||
            !Number.isInteger(weeklyGoal) ||
            weeklyGoal < 1 ||
            weeklyGoal > 7
        ) {
            alert("請輸入正確的習慣名稱及每週目標（1～7 次）。");
            return;
        }

        const habit = {
            id: crypto.randomUUID(),
            name,
            weeklyGoal,
            goal: weeklyGoal,
            iconShape: shape,
            iconColor: color,
            completedDates: []
        };

        await saveHabit(habit);

        document.getElementById("habitForm").reset();
        document.getElementById("habitGoal").value = 3;

        await renderAll();

        alert("新增習慣成功！");
    }
);


/* =========================
   月曆追蹤
========================= */

let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth();

let selectedDate = getToday();

async function renderCalendar() {
    const habits = await getAllHabits();

    const grid = document.getElementById("calendarGrid");

    grid.innerHTML = "";

    document.getElementById("calendarMonth").textContent =
        `${calendarYear} 年 ${calendarMonth + 1} 月`;

    const dayNames = [
        "日", "一", "二", "三", "四", "五", "六"
    ];

    dayNames.forEach(day => {
        const item = document.createElement("div");

        item.className = "calendar-day-name";
        item.textContent = day;

        grid.append(item);
    });

    const firstDay =
        new Date(calendarYear, calendarMonth, 1).getDay();

    const daysInMonth =
        new Date(calendarYear, calendarMonth + 1, 0).getDate();

    for (let i = 0; i < firstDay; i++) {
        const blank = document.createElement("div");
        grid.append(blank);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateString =
            `${calendarYear}-${String(calendarMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        const hasRecord = habits.some(habit =>
            (habit.completedDates || []).includes(dateString)
        );

        const button = document.createElement("button");

        button.className = "calendar-day";
        button.textContent = day;

        if (hasRecord) {
            button.classList.add("has-record");
        }

        if (dateString === getToday()) {
            button.classList.add("today");
        }

        if (dateString === selectedDate) {
            button.classList.add("selected");
        }

        button.addEventListener("click", async () => {
            selectedDate = dateString;

            await renderCalendar();
            await renderSelectedDate();
        });

        grid.append(button);
    }
}

async function renderSelectedDate() {
    const habits = await getAllHabits();

    document.getElementById("selectedDateTitle").textContent =
        `${formatDate(selectedDate)} 的紀錄`;

    const container =
        document.getElementById("selectedDateHabits");

    container.innerHTML = "";

    const completedHabits = habits.filter(habit =>
        (habit.completedDates || []).includes(selectedDate)
    );

    if (completedHabits.length === 0) {
        const empty = document.createElement("p");

        empty.className = "empty-message";
        empty.textContent = "這一天沒有完成的習慣紀錄。";

        container.append(empty);
        return;
    }

    completedHabits.forEach(habit => {
        const card = document.createElement("div");

        card.className = "habit-card is-completed";

        const icon = document.createElement("span");

        icon.className =
            `habit-icon shape-${habit.iconShape || "circle"}`;

        icon.style.backgroundColor =
            habit.iconColor || "#A8B5A0";

        const info = document.createElement("div");
        info.className = "habit-info";

        const name = document.createElement("h4");
        name.textContent = habit.name;

        const description = document.createElement("p");
        description.textContent = "已完成 ✓";

        info.append(name, description);
        card.append(icon, info);

        container.append(card);
    });
}

document.getElementById("prevMonth").addEventListener(
    "click",
    async () => {
        calendarMonth--;

        if (calendarMonth < 0) {
            calendarMonth = 11;
            calendarYear--;
        }

        await renderCalendar();
    }
);

document.getElementById("nextMonth").addEventListener(
    "click",
    async () => {
        calendarMonth++;

        if (calendarMonth > 11) {
            calendarMonth = 0;
            calendarYear++;
        }

        await renderCalendar();
    }
);


/* =========================
   月回顧
========================= */

let statsYear = new Date().getFullYear();
let statsMonth = new Date().getMonth();

// 找出指定月份內的所有星期日
function getSundaysInMonth(year, month) {
    const daysInMonth =
        new Date(year, month + 1, 0).getDate();

    const sundays = [];

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);

        if (date.getDay() === 0) {
            sundays.push(toDateString(date));
        }
    }

    return sundays;
}

// 計算某個習慣在指定星期日開始的一週內完成幾次
function getCountForWeek(habit, sundayString) {
    const weekStart = parseLocalDate(sundayString);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    return (habit.completedDates || []).filter(date => {
        const completedDate = parseLocalDate(date);

        return completedDate >= weekStart &&
            completedDate <= weekEnd;
    }).length;
}

async function renderStats() {
    const habits = await getAllHabits();

    const today = parseLocalDate(getToday());

    const selectedMonthFirstDay =
        new Date(statsYear, statsMonth, 1);

    const selectedMonthLastDay =
        new Date(statsYear, statsMonth + 1, 0);

    const daysInMonth = selectedMonthLastDay.getDate();

    document.getElementById("statsMonthTitle").textContent =
        `${statsYear} 年 ${statsMonth + 1} 月`;

    // 該月份內開始的星期日
    let sundays = getSundaysInMonth(statsYear, statsMonth);

    // 未來週次不納入目前的統計
    sundays = sundays.filter(sunday => {
        return parseLocalDate(sunday) <= today;
    });

    let totalMonthlyCheckins = 0;
    let totalMonthlyGoalUnits = 0;
    let totalCompletedGoalUnits = 0;
    let activeHabitCount = 0;

    const monthStartString = toDateString(selectedMonthFirstDay);
    const monthEndString = toDateString(selectedMonthLastDay);

    habits.forEach(habit => {
        const dates = habit.completedDates || [];

        const monthDates = dates.filter(date =>
            date >= monthStartString &&
            date <= monthEndString
        );

        totalMonthlyCheckins += monthDates.length;

        if (monthDates.length > 0) {
            activeHabitCount++;
        }

        const weeklyGoal = habit.weeklyGoal ?? habit.goal ?? 1;

        sundays.forEach(sunday => {
            const weeklyCount = getCountForWeek(habit, sunday);

            // 每週最多計入目標次數，超過目標不會增加達成率
            totalMonthlyGoalUnits += weeklyGoal;

            totalCompletedGoalUnits +=
                Math.min(weeklyCount, weeklyGoal);
        });
    });

    const rate = totalMonthlyGoalUnits === 0
        ? 0
        : Math.round(
            totalCompletedGoalUnits / totalMonthlyGoalUnits * 100
        );

    document.getElementById("monthTotal").textContent =
        totalMonthlyCheckins;

    document.getElementById("monthRate").textContent =
        `${rate}%`;

    document.getElementById("monthActiveHabits").textContent =
        activeHabitCount;

    document.getElementById("habitTotal").textContent =
        habits.length;

    const explanation =
        document.getElementById("statsExplanation");

    if (sundays.length === 0) {
        explanation.textContent =
            "這個月份尚未開始任何完整週期，因此目前沒有每週目標達成率。";
    } else {
        explanation.textContent =
            `本月共有 ${sundays.length} 個已開始的週期。每週從星期日開始，星期六結束。每週目標達成率以各習慣的每週目標計算，超過目標的次數不會額外增加比率。月初在上個月開始的那一週，不列入本月週目標達成率。`;
    }

    // 各習慣統計
    const container = document.getElementById("habitStats");

    container.innerHTML = "";

    if (habits.length === 0) {
        const empty = document.createElement("p");

        empty.className = "empty-message";
        empty.textContent = "尚無習慣紀錄。";

        container.append(empty);
        return;
    }

    habits.forEach(habit => {
        const dates = habit.completedDates || [];

        const monthDates = dates.filter(date =>
            date >= monthStartString &&
            date <= monthEndString
        );

        const weeklyGoal = habit.weeklyGoal ?? habit.goal ?? 1;

        let achievedUnits = 0;
        let possibleUnits = 0;
        let achievedWeeks = 0;

        sundays.forEach(sunday => {
            const weeklyCount = getCountForWeek(habit, sunday);

            possibleUnits += weeklyGoal;

            achievedUnits += Math.min(weeklyCount, weeklyGoal);

            if (weeklyCount >= weeklyGoal) {
                achievedWeeks++;
            }
        });

        const habitRate = possibleUnits === 0
            ? 0
            : Math.round(achievedUnits / possibleUnits * 100);

        const row = document.createElement("div");
        row.className = "stats-row";

        const top = document.createElement("div");
        top.className = "stats-row-top";

        const name = document.createElement("strong");
        name.textContent = habit.name;

        const count = document.createElement("span");
        count.textContent = `${monthDates.length} 次`;

        top.append(name, count);

        const bar = document.createElement("div");
        bar.className = "progress-bar";

        const fill = document.createElement("div");
        fill.className = "progress-fill";

        fill.style.width = `${habitRate}%`;

        bar.append(fill);

        const detail = document.createElement("p");

        detail.textContent =
            sundays.length === 0
                ? `每週目標 ${weeklyGoal} 次｜尚無可統計週期`
                : `每週目標 ${weeklyGoal} 次｜達標 ${achievedWeeks} / ${sundays.length} 週｜週目標進度 ${habitRate}%`;

        row.append(top, bar, detail);

        container.append(row);
    });
}

document.getElementById("prevStatsMonth").addEventListener(
    "click",
    async () => {
        statsMonth--;

        if (statsMonth < 0) {
            statsMonth = 11;
            statsYear--;
        }

        await renderStats();
    }
);

document.getElementById("nextStatsMonth").addEventListener(
    "click",
    async () => {
        statsMonth++;

        if (statsMonth > 11) {
            statsMonth = 0;
            statsYear++;
        }

        await renderStats();
    }
);


/* =========================
   頁面切換
========================= */

async function switchPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.toggle("active", page.id === pageId);
    });

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageId
        );
    });

    if (pageId === "homePage") {
        await renderHome();
    }

    if (pageId === "habitsPage") {
        await renderHabitsPage();
    }

    if (pageId === "trackingPage") {
        await renderCalendar();
        await renderSelectedDate();
    }

    if (pageId === "statsPage") {
        await renderStats();
    }
}

document.querySelectorAll(".nav-item, .text-button").forEach(button => {
    button.addEventListener("click", () => {
        switchPage(button.dataset.page);
    });
});


/* =========================
   深色模式
========================= */

function toggleTheme() {
    document.body.classList.toggle("dark");

    const isDark =
        document.body.classList.contains("dark");

    localStorage.setItem(
        "habitTheme",
        isDark ? "dark" : "light"
    );

    document.getElementById("themeToggle").textContent =
        isDark ? "☀" : "☾";
}

function loadTheme() {
    const savedTheme =
        localStorage.getItem("habitTheme");

    if (savedTheme === "dark") {
        document.body.classList.add("dark");

        document.getElementById("themeToggle").textContent = "☀";
    }
}

document.getElementById("themeToggle").addEventListener(
    "click",
    toggleTheme
);

document.getElementById("settingThemeToggle").addEventListener(
    "click",
    toggleTheme
);


/* =========================
   資料匯出
========================= */

document.getElementById("exportButton").addEventListener(
    "click",
    async () => {
        const habits = await getAllHabits();

        const backup = {
            app: "MyLittleHabits",
            version: 2,
            exportedAt: new Date().toISOString(),
            habits
        };

        const blob = new Blob(
            [JSON.stringify(backup, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = `MyLittleHabits-${getToday()}.json`;

        link.click();

        URL.revokeObjectURL(url);
    }
);


/* =========================
   資料匯入
========================= */

document.getElementById("importFile").addEventListener(
    "change",
    async (event) => {
        const file = event.target.files[0];

        if (!file) return;

        try {
            const text = await file.text();
            const backup = JSON.parse(text);

            if (
                backup.app !== "MyLittleHabits" ||
                !Array.isArray(backup.habits)
            ) {
                throw new Error("備份檔案格式不正確。");
            }

            const validHabits = backup.habits.every(habit => {
                return (
                    habit &&
                    typeof habit.id === "string" &&
                    typeof habit.name === "string" &&
                    Array.isArray(habit.completedDates || []) &&
                    Number.isInteger(
                        Number(habit.weeklyGoal ?? habit.goal ?? 1)
                    ) &&
                    Number(habit.weeklyGoal ?? habit.goal ?? 1) >= 1 &&
                    Number(habit.weeklyGoal ?? habit.goal ?? 1) <= 7
                );
            });

            if (!validHabits) {
                throw new Error("備份資料內容不完整或每週目標不正確。");
            }

            const confirmed = confirm(
                "匯入備份將取代目前所有習慣與打卡紀錄，確定繼續嗎？"
            );

            if (!confirmed) {
                event.target.value = "";
                return;
            }

            await replaceAllHabits(backup.habits);

            await renderAll();

            alert("資料匯入成功！");

        } catch (error) {
            alert("匯入失敗：" + error.message);
        }

        event.target.value = "";
    }
);


/* =========================
   更新所有畫面
========================= */

async function renderAll() {
    await renderHome();
    await renderHabitsPage();
    await renderStats();

    if (
        document.getElementById("trackingPage")
            .classList.contains("active")
    ) {
        await renderCalendar();
        await renderSelectedDate();
    }
}


/* =========================
   啟動程式
========================= */

async function init() {
    try {
        await openDatabase();

        await createDefaultHabits();

        showTodayDate();
        loadTheme();

        await renderAll();

    } catch (error) {
        console.error("程式初始化失敗：", error);

        alert("資料庫載入失敗，請重新整理頁面。");
    }
}

init();
