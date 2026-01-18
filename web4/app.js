document.addEventListener('DOMContentLoaded', () => {

    // =========================
    // SUPABASE KONFIG
    // =========================
    const SUPABASE_URL = 'https://attlgtbulotuwcmogpkk.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF0dGxndGJ1bG90dXdjbW9ncGtrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg3Mzg3OTcsImV4cCI6MjA4NDMxNDc5N30.dipIRLyJql1Cjt_ZZET3qLKH8mfSZYU5jU3NFJqyDsk';

    if (!window.supabase) {
        alert('Brak supabase-js. Sprawdź czy dodałeś <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script> w index.html');
        return;
    }

    const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // =========================
    // AUTH UI
    // =========================
    const appArea = document.getElementById('app-area');
    const authEmail = document.getElementById('auth-email');
    const authPassword = document.getElementById('auth-password');
    const btnLogin = document.getElementById('btn-login');
    const btnRegister = document.getElementById('btn-register');
    const btnLogout = document.getElementById('btn-logout');
    const authStatus = document.getElementById('auth-status');

    // NOTES UI
    const noteTitleInput = document.getElementById('note-title');
    const noteContentInput = document.getElementById('note-content');
    const addNoteBtn = document.getElementById('add-note-btn');
    const notesList = document.getElementById('notes-list');

    // =========================
    // === SELEKTORY DOM (TASKI) ===
    // =========================
    const taskForm = document.getElementById('task-form');
    const taskNameInput = document.getElementById('task-name');
    const assigneeInput = document.getElementById('assignee');
    const prioritySelect = document.getElementById('priority');
    const deadlineInput = document.getElementById('deadline');
    const tagsInput = document.getElementById('tags');
    const quickTagsContainer = document.getElementById('quick-tags-container');
    const taskList = document.getElementById('task-list');
    const filterButtons = document.getElementById('filters');
    const textFilterInput = document.getElementById('filter-text');
    const clearAllBtn = document.getElementById('clear-all-btn');
    const addTaskBtn = document.getElementById('add-task-btn');
    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    const formTitle = document.getElementById('form-title');

    // =========================
    // === STAN APLIKACJI ===
    // =========================
    let currentUser = null;

    let tasks = [];
    let currentFilter = 'all';
    let editState = null;

    // =========================
    // === INICJALIZACJA MATERIALIZE ===
    // =========================
    M.AutoInit();
    const tagsInstance = M.Chips.getInstance(tagsInput);

    // =========================
    // === MAPOWANIE PRIORYTETÓW (renderTasks) ===
    // =========================
    const priorityMap = {
        high: '<span class="new badge red" data-badge-caption="Wysoki"></span>',
        medium: '<span class="new badge orange" data-badge-caption="Średni"></span>',
        low: '<span class="new badge green" data-badge-caption="Niski"></span>'
    };

    // =========================
    // === HELPERS ===
    // =========================
    const toastError = (msg) => M.toast({ html: msg, classes: 'red' });
    const toastOk = (msg) => M.toast({ html: msg, classes: 'green' });

    const setAppVisible = (visible) => {
        appArea.style.display = visible ? 'block' : 'none';
        btnLogout.style.display = visible ? 'inline-block' : 'none';
        if (!visible) {
            tasks = [];
            renderTasks();
            notesList.innerHTML = '';
        }
    };

    const requireLogin = () => {
        if (!currentUser) {
            throw new Error('Najpierw zaloguj się');
        }
    };

    const dbTaskToUi = (row) => ({
        id: row.id,
        name: row.name,
        assignee: row.assignee || '',
        priority: row.priority || 'low',
        deadline: row.deadline || '',
        tags: Array.isArray(row.tags) ? row.tags : (row.tags || []),
        isCompleted: !!row.is_completed
    });

    // =========================
    // === TASKS: LOAD/CRUD (SUPABASE) ===
    // =========================
    const loadTasks = async () => {
        requireLogin();
        const { data, error } = await sb
            .from('tasks')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        tasks = (data || []).map(dbTaskToUi);
        renderTasks();
    };

    const createTask = async (taskData) => {
        requireLogin();
        const payload = {
            user_id: currentUser.id,
            name: taskData.name,
            assignee: taskData.assignee || '',
            priority: taskData.priority || 'low',
            deadline: taskData.deadline || '',
            tags: taskData.tags || [],
            is_completed: false
        };

        const { error } = await sb.from('tasks').insert([payload]);
        if (error) throw error;
        await loadTasks();
    };

    const updateTask = async (taskId, taskData, keepCompleted) => {
        requireLogin();
        const payload = {
            name: taskData.name,
            assignee: taskData.assignee || '',
            priority: taskData.priority || 'low',
            deadline: taskData.deadline || '',
            tags: taskData.tags || [],
            is_completed: !!keepCompleted,
            updated_at: new Date().toISOString()
        };

        const { error } = await sb.from('tasks').update(payload).eq('id', taskId);
        if (error) throw error;
        await loadTasks();
    };

    const toggleTaskCompleted = async (taskId, newValue) => {
        requireLogin();
        const { error } = await sb
            .from('tasks')
            .update({ is_completed: !!newValue, updated_at: new Date().toISOString() })
            .eq('id', taskId);

        if (error) throw error;
        await loadTasks();
    };

    const deleteTask = async (taskId) => {
        requireLogin();
        const { error } = await sb.from('tasks').delete().eq('id', taskId);
        if (error) throw error;
        await loadTasks();
    };

    const deleteAllTasks = async () => {
        requireLogin();
        const { error } = await sb.from('tasks').delete().eq('user_id', currentUser.id);
        if (error) throw error;
        await loadTasks();
    };

    // =========================
    // === NOTES: LOAD/CRUD (SUPABASE) ===
    // =========================
    const renderNotes = (notes) => {
        notesList.innerHTML = '';
        if (!notes.length) {
            notesList.innerHTML = '<li class="collection-item center-align grey-text">Brak notatek.</li>';
            return;
        }

        notes.forEach(n => {
            const li = document.createElement('li');
            li.className = 'collection-item';
            li.dataset.id = n.id;

            li.innerHTML = `
                <div>
                    <div style="font-weight: 600;">${escapeHtml(n.title)}</div>
                    <div class="grey-text" style="white-space: pre-wrap;">${escapeHtml(n.content)}</div>
                </div>
                <a href="#!" class="secondary-content delete-note tooltipped" data-position="top" data-tooltip="Usuń notatkę">
                    <i class="material-icons red-text">delete</i>
                </a>
            `;
            notesList.appendChild(li);
        });

        M.Tooltip.init(document.querySelectorAll('.tooltipped'));
    };

    const loadNotes = async () => {
        requireLogin();
        const { data, error } = await sb
            .from('notes')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;
        renderNotes(data || []);
    };

    const createNote = async (title, content) => {
        requireLogin();
        const t = (title || '').trim();
        const c = (content || '').trim();
        if (!t) throw new Error('Tytuł notatki jest wymagany');
        if (!c) throw new Error('Treść notatki jest wymagana');

        const payload = {
            user_id: currentUser.id,
            title: t,
            content: c
        };

        const { error } = await sb.from('notes').insert([payload]);
        if (error) throw error;

        noteTitleInput.value = '';
        noteContentInput.value = '';
        M.updateTextFields();

        await loadNotes();
        toastOk('Notatka zapisana');
    };

    const deleteNote = async (noteId) => {
        requireLogin();
        const { error } = await sb.from('notes').delete().eq('id', noteId);
        if (error) throw error;
        await loadNotes();
        toastOk('Notatka usunięta');
    };

    // =========================
    // === RENDER TASKS (Twoje) ===
    // =========================
    const renderTasks = () => {
        const filterText = (textFilterInput.value || '').toLowerCase();

        const filteredTasks = tasks.filter(task =>
            ((currentFilter === 'all') || (currentFilter === 'active' && !task.isCompleted) || (currentFilter === 'completed' && task.isCompleted)) &&
            ((task.name || '').toLowerCase().includes(filterText) || (task.assignee || '').toLowerCase().includes(filterText))
        );

        taskList.innerHTML = '';
        if (filteredTasks.length === 0) {
            taskList.innerHTML = '<li class="collection-item center-align grey-text">Brak zadań do wyświetlenia.</li>';
            return;
        }

        filteredTasks.forEach(task => {
            const li = document.createElement('li');
            li.className = `collection-item ${task.isCompleted ? 'completed' : ''}`;
            li.dataset.id = task.id;

            li.innerHTML = `
                <a href="#!" class="complete-btn tooltipped" data-position="top" data-tooltip="${task.isCompleted ? 'Przywróć zadanie' : 'Zakończ zadanie'}">
                    <i class="material-icons">${task.isCompleted ? 'undo' : 'check'}</i>
                </a>
                <div class="task-content">
                    <span class="title task-title">${escapeHtml(task.name)}</span>
                    <div class="task-details">
                        <p><strong>Wykonawca:</strong> ${escapeHtml(task.assignee || 'Nieprzypisany')}</p>
                        <p><strong>Termin:</strong> ${escapeHtml(task.deadline || 'Brak')}</p>
                    </div>
                    <div class="task-tags">${(task.tags || []).map(tag => `<div class="chip">${escapeHtml(tag)}</div>`).join(' ')}</div>
                </div>
                <div class="secondary-content">
                    ${priorityMap[task.priority] || priorityMap['low']}
                    <div class="action-buttons">
                        <a href="#!" class="edit-item tooltipped" data-position="top" data-tooltip="Edytuj"><i class="material-icons blue-text text-darken-2">edit</i></a>
                        <a href="#!" class="delete-item tooltipped" data-position="top" data-tooltip="Usuń"><i class="material-icons red-text">delete</i></a>
                    </div>
                </div>
            `;
            taskList.appendChild(li);
        });

        M.Tooltip.init(document.querySelectorAll('.tooltipped'));
    };

    const clearForm = () => {
        taskForm.reset();
        if (tagsInstance) {
            while (tagsInstance.chipsData.length > 0) tagsInstance.deleteChip(0);
        }
        M.updateTextFields();
    };

    const setEditState = (task) => {
        if (task) {
            editState = task.id;
            formTitle.textContent = 'Edytuj zadanie';
            addTaskBtn.innerHTML = 'Aktualizuj zadanie <i class="material-icons right">save</i>';
            cancelEditBtn.style.display = 'inline-block';

            taskNameInput.value = task.name;
            assigneeInput.value = task.assignee;
            prioritySelect.value = task.priority;
            deadlineInput.value = task.deadline;

            if (tagsInstance) {
                while (tagsInstance.chipsData.length > 0) tagsInstance.deleteChip(0);
                (task.tags || []).forEach(tag => tagsInstance.addChip({ tag: tag }));
            }

            M.updateTextFields();
            M.FormSelect.init(prioritySelect);
        } else {
            editState = null;
            formTitle.textContent = 'Nowe zadanie';
            addTaskBtn.innerHTML = 'Dodaj zadanie <i class="material-icons right">send</i>';
            cancelEditBtn.style.display = 'none';
            clearForm();
        }
    };

    // =========================
    // === EVENT HANDLERS ===
    // =========================
    const submitTaskHandler = async (e) => {
        e.preventDefault();

        try {
            requireLogin();

            const name = (taskNameInput.value || '').trim();
            if (!name) return toastError('Nazwa zadania jest wymagana!');

            const taskData = {
                name: name,
                assignee: assigneeInput.value || '',
                priority: prioritySelect.value || 'low',
                deadline: deadlineInput.value || '',
                tags: tagsInstance ? tagsInstance.chipsData.map(chip => chip.tag) : []
            };

            if (editState === null) {
                await createTask(taskData);
                toastOk('Zadanie dodane!');
            } else {
                const old = tasks.find(t => t.id === editState);
                const keepCompleted = old ? old.isCompleted : false;
                await updateTask(editState, taskData, keepCompleted);
                toastOk('Zadanie zaktualizowane!');
                setEditState(null);
            }

            clearForm();
        } catch (err) {
            toastError(err.message || 'Błąd');
        }
    };

    const taskListClickHandler = async (e) => {
        const li = e.target.closest('.collection-item');
        if (!li) return;

        const taskId = li.dataset.id;

        try {
            requireLogin();

            if (e.target.closest('.delete-item')) {
                if (confirm('Czy na pewno chcesz usunąć to zadanie?')) {
                    await deleteTask(taskId);
                    toastOk('Zadanie usunięte');
                }
            } else if (e.target.closest('.edit-item')) {
                const taskToEdit = tasks.find(task => task.id === taskId);
                setEditState(taskToEdit);
                window.scrollTo(0, 0);
            } else if (e.target.closest('.complete-btn')) {
                const t = tasks.find(x => x.id === taskId);
                if (!t) return;
                await toggleTaskCompleted(taskId, !t.isCompleted);
            }
        } catch (err) {
            toastError(err.message || 'Błąd');
        }
    };

    const quickTagClickHandler = (e) => {
        if (e.target.classList.contains('quick-tag') && tagsInstance) {
            const tagText = e.target.textContent;
            if (!tagsInstance.chipsData.map(chip => chip.tag).includes(tagText)) {
                tagsInstance.addChip({ tag: tagText });
            } else {
                M.toast({ html: 'Tag już został dodany', classes: 'blue-grey lighten-2' });
            }
        }
    };

    const filterStatusHandler = (e) => {
        e.preventDefault();
        const filterBtn = e.target.closest('.filter-btn');
        if (!filterBtn) return;
        document.querySelectorAll('#filters .filter-btn').forEach(btn => btn.classList.remove('active'));
        filterBtn.classList.add('active');
        currentFilter = filterBtn.dataset.filter;
        renderTasks();
    };

    const escapeHtml = (str) => (str || '').replace(/[&<>"']/g, (m) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    }[m]));

    // =========================
    // AUTH ACTIONS
    // =========================
    const setAuthStatus = (msg) => {
        authStatus.textContent = msg || '';
    };

    const register = async () => {
        const email = (authEmail.value || '').trim();
        const password = authPassword.value || '';
        if (!email || !password) throw new Error('Email i hasło są wymagane');

        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;

        if (!data.session) {
            setAuthStatus('Konto utworzone. Jeśli masz włączone potwierdzanie email, sprawdź skrzynkę i potwierdź.');
        } else {
            setAuthStatus('Konto utworzone i zalogowano.');
        }
    };

    const login = async () => {
        const email = (authEmail.value || '').trim();
        const password = authPassword.value || '';
        if (!email || !password) throw new Error('Email i hasło są wymagane');

        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;

        currentUser = data.user;
        setAuthStatus(`Zalogowano jako: ${currentUser.email}`);
        setAppVisible(true);

        await loadTasks();
        await loadNotes();
    };

    const logout = async () => {
        const { error } = await sb.auth.signOut();
        if (error) throw error;

        currentUser = null;
        setAuthStatus('Wylogowano.');
        setAppVisible(false);
    };

    // =========================
    // START
    // =========================
    const boot = async () => {
        // task UI events
        taskForm.addEventListener('submit', submitTaskHandler);
        cancelEditBtn.addEventListener('click', () => setEditState(null));
        clearAllBtn.addEventListener('click', async () => {
            try {
                requireLogin();
                if (confirm('Czy na pewno chcesz usunąć WSZYSTKIE zadania?')) {
                    await deleteAllTasks();
                    toastOk('Wszystkie zadania usunięte');
                }
            } catch (err) {
                toastError(err.message || 'Błąd');
            }
        });

        taskList.addEventListener('click', taskListClickHandler);
        quickTagsContainer.addEventListener('click', quickTagClickHandler);
        filterButtons.addEventListener('click', filterStatusHandler);
        textFilterInput.addEventListener('keyup', renderTasks);

        // auth events
        btnRegister.addEventListener('click', async () => {
            try {
                await register();
                toastOk('Rejestracja OK');
            } catch (err) {
                toastError(err.message || 'Błąd');
            }
        });

        btnLogin.addEventListener('click', async () => {
            try {
                await login();
                toastOk('Zalogowano');
            } catch (err) {
                toastError(err.message || 'Błąd');
            }
        });

        btnLogout.addEventListener('click', async () => {
            try {
                await logout();
            } catch (err) {
                toastError(err.message || 'Błąd');
            }
        });

        // notes events
        addNoteBtn.addEventListener('click', async () => {
            try {
                await createNote(noteTitleInput.value, noteContentInput.value);
            } catch (err) {
                toastError(err.message || 'Błąd');
            }
        });

        notesList.addEventListener('click', async (e) => {
            const del = e.target.closest('.delete-note');
            if (!del) return;
            const li = e.target.closest('.collection-item');
            if (!li) return;
            const id = li.dataset.id;

            try {
                await deleteNote(id);
            } catch (err) {
                toastError(err.message || 'Błąd');
            }
        });

        // session restore
        const { data } = await sb.auth.getSession();
        const session = data.session;

        if (session && session.user) {
            currentUser = session.user;
            setAuthStatus(`Zalogowano jako: ${currentUser.email}`);
            setAppVisible(true);
            await loadTasks();
            await loadNotes();
        } else {
            setAuthStatus('Zaloguj się lub załóż konto.');
            setAppVisible(false);
        }
    };

    boot().catch((err) => {
        toastError(err.message || 'Błąd startu aplikacji');
        setAppVisible(false);
    });
});
