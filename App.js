import React, { useState, useMemo, useEffect } from 'react';
import { 
  LayoutDashboard, Plus, Trash2, CheckSquare, Square, ChevronDown, ChevronRight, 
  Folder, Filter, MoreVertical, CheckCircle2, Circle, AlertCircle, ArrowUpDown, 
  ArrowUp, ArrowDown, X, Briefcase, Code2, Megaphone, Smartphone, PenTool, Globe, 
  ShoppingCart, Database, Music, Palette, BookOpen, Camera, Video, Gamepad2, 
  Headphones, Monitor, Calculator, Coffee, Utensils, Dumbbell, Plane, Hammer, 
  Lightbulb, Home, Car, ListTodo, Edit, Sun, Moon, Pencil, Cloud, WifiOff
} from 'lucide-react';

// Importamos Firebase (Versión Modular)
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot,
  enableIndexedDbPersistence,
  query,
  orderBy
} from 'firebase/firestore';

// --- CONFIGURACIÓN DE FIREBASE ---
const firebaseConfig = JSON.parse(typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app';

// Inicialización segura
let db, auth;
try {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  enableIndexedDbPersistence(db).catch((err) => {
    console.log("Persistencia offline no disponible en este entorno", err.code);
  });
} catch (e) {
  console.error("Esperando configuración de Firebase...");
}

// --- CONSTANTES UI ---

const PRIORITIES = {
  HIGH: { label: 'Alta', value: 'HIGH', level: 3, color: 'text-red-700 bg-red-50 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800' },
  MEDIUM: { label: 'Media', value: 'MEDIUM', level: 2, color: 'text-orange-700 bg-orange-50 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800' },
  LOW: { label: 'Baja', value: 'LOW', level: 1, color: 'text-blue-700 bg-blue-50 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800' }
};

const STATUSES = {
  TODO: { label: 'Pendiente', level: 1, color: 'text-slate-600 bg-slate-100 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700' },
  IN_PROGRESS: { label: 'En Progreso', level: 2, color: 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800' },
  DONE: { label: 'Completada', level: 3, color: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800' }
};

const PROJECT_COLORS = [
  'bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-yellow-500', 'bg-lime-500', 
  'bg-green-500', 'bg-emerald-500', 'bg-teal-500', 'bg-cyan-500', 'bg-sky-500', 
  'bg-blue-500', 'bg-indigo-500', 'bg-violet-500', 'bg-purple-500', 'bg-fuchsia-500', 
  'bg-pink-500', 'bg-rose-500', 'bg-slate-500', 'bg-stone-500', 'bg-zinc-500'
];

const ICONS = {
  Folder, Briefcase, Code: Code2, Web: Globe, Data: Database, Mobile: Smartphone, 
  Monitor, Calculator, Design: PenTool, Palette, Music, Camera, Video, Book: BookOpen, 
  Idea: Lightbulb, Megaphone, Shop: ShoppingCart, Game: Gamepad2, Audio: Headphones, 
  Coffee, Food: Utensils, Gym: Dumbbell, Travel: Plane, Build: Hammer, Home, Car
};

export default function App() {
  const [projects, setProjects] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // UI States
  const [activeView, setActiveView] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState(null);
  const [darkMode, setDarkMode] = useState(false);

  // --- 1. AUTENTICACIÓN ---
  useEffect(() => {
    if (!auth) return;
    
    const initAuth = async () => {
      if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
        await signInWithCustomToken(auth, __initial_auth_token);
      } else {
        await signInAnonymously(auth);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- 2. SINCRONIZACIÓN DE DATOS ---
  useEffect(() => {
    if (!user || !db) return;
    const projectsRef = collection(db, 'artifacts', appId, 'users', user.uid, 'projects');
    const q = query(projectsRef); 

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const projectsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      projectsData.sort((a, b) => a.createdAt - b.createdAt);
      setProjects(projectsData);
      setLoading(false);
    }, (error) => {
      console.error("Error syncing projects:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // --- 3. OPERACIONES CRUD ---

  const handleCreateProject = async (projectData) => {
    if (!user) return;
    const newProject = {
      name: projectData.name,
      description: projectData.description || "Sin descripción",
      color: projectData.color,
      icon: projectData.icon,
      createdAt: Date.now(),
      tasks: []
    };
    
    try {
      const docRef = await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'projects'), newProject);
      setShowProjectModal(false);
      setActiveView(docRef.id);
    } catch (e) {
      console.error("Error adding project: ", e);
    }
  };

  const handleUpdateProject = async (projectData) => {
    if (!user || !projectToEdit) return;
    const projectRef = doc(db, 'artifacts', appId, 'users', user.uid, 'projects', projectToEdit.id);
    await updateDoc(projectRef, {
      name: projectData.name,
      description: projectData.description,
      color: projectData.color,
      icon: projectData.icon
    });
    setShowProjectModal(false);
    setProjectToEdit(null);
  };

  const deleteProject = async (id) => {
    if (window.confirm("¿Seguro que quieres eliminar este proyecto?")) {
      await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'projects', id));
      if (activeView === id) setActiveView('dashboard');
    }
  };

  const updateProjectTasks = async (projectId, newTasks) => {
    const projectRef = doc(db, 'artifacts', appId, 'users', user.uid, 'projects', projectId);
    await updateDoc(projectRef, { tasks: newTasks });
  };

  const addTask = (projectId, taskTitle, priority) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const newTask = {
      id: Date.now(),
      title: taskTitle,
      priority: priority,
      status: "TODO",
      subtasks: []
    };
    updateProjectTasks(projectId, [...project.tasks, newTask]);
  };

  const updateTaskStatus = (projectId, taskId, newStatus) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const updatedTasks = project.tasks.map(t => 
      t.id === taskId ? { ...t, status: newStatus } : t
    );
    updateProjectTasks(projectId, updatedTasks);
  };

  const deleteTask = (projectId, taskId) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const updatedTasks = project.tasks.filter(t => t.id !== taskId);
    updateProjectTasks(projectId, updatedTasks);
  };

  const handleUpdateTask = (taskData) => {
    const project = projects.find(p => p.id === taskToEdit.projectId);
    if (!project) return;
    const updatedTasks = project.tasks.map(t => 
      t.id === taskToEdit.id ? { ...t, title: taskData.title, priority: taskData.priority } : t
    );
    updateProjectTasks(taskToEdit.projectId, updatedTasks);
    setShowTaskModal(false);
    setTaskToEdit(null);
  };

  const calculateAutoStatus = (subtasks, currentStatus) => {
    if (!subtasks || subtasks.length === 0) return currentStatus;
    const completedCount = subtasks.filter(st => st.completed).length;
    const totalCount = subtasks.length;
    if (completedCount === 0) return 'TODO';
    if (completedCount === totalCount) return 'DONE';
    return 'IN_PROGRESS';
  };

  const addSubtask = (projectId, taskId, subtaskTitle) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const updatedTasks = project.tasks.map(t => {
      if (t.id === taskId) {
        const newSubtasks = [...t.subtasks, { id: Date.now(), title: subtaskTitle, completed: false }];
        return { ...t, subtasks: newSubtasks, status: calculateAutoStatus(newSubtasks, t.status) };
      }
      return t;
    });
    updateProjectTasks(projectId, updatedTasks);
  };

  const toggleSubtask = (projectId, taskId, subtaskId) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;
    const updatedTasks = project.tasks.map(t => {
      if (t.id === taskId) {
        const updatedSubtasks = t.subtasks.map(st => 
          st.id === subtaskId ? { ...st, completed: !st.completed } : st
        );
        return { ...t, subtasks: updatedSubtasks, status: calculateAutoStatus(updatedSubtasks, t.status) };
      }
      return t;
    });
    updateProjectTasks(projectId, updatedTasks);
  };

  const openEditProjectModal = (project) => {
    setProjectToEdit(project);
    setShowProjectModal(true);
  };

  const openEditTaskModal = (task, projectId) => {
    setTaskToEdit({ ...task, projectId });
    setShowTaskModal(true);
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500">
        <div className="flex flex-col items-center gap-4 animate-pulse">
           <Cloud size={48} className="text-indigo-500"/>
           <p className="font-medium">Sincronizando ARPIA...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${darkMode ? 'dark' : ''}`}>
      <div className="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-200">
        
        {/* Sidebar */}
        <aside className={`${isSidebarOpen ? 'w-64' : 'w-20'} bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-all duration-300 shadow-sm z-20`}>
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between h-16">
            {isSidebarOpen && <h1 className="font-bold text-xl text-indigo-600 dark:text-indigo-400 tracking-tight">ARPIA</h1>}
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400 transition-colors">
              {isSidebarOpen ? <ChevronDown className="rotate-90" size={20}/> : <MoreVertical size={20}/>}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
            <button 
              onClick={() => setActiveView('dashboard')}
              className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 ${activeView === 'dashboard' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 shadow-sm' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'}`}
            >
              <LayoutDashboard size={20} className={activeView === 'dashboard' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'} />
              {isSidebarOpen && <span className="font-medium">Tablón Principal</span>}
            </button>

            <div className="pt-6 pb-2">
              {isSidebarOpen && (
                <div className="flex items-center justify-between px-3 mb-3">
                  <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Proyectos</p>
                  <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">{projects.length}</span>
                </div>
              )}
              {projects.map(project => {
                const IconComponent = ICONS[project.icon] || Folder;
                const isActive = activeView === project.id;
                return (
                  <div key={project.id} className="group relative flex items-center mb-1">
                    <button 
                      onClick={() => setActiveView(project.id)}
                      className={`
                        flex-1 flex items-center gap-3 p-3 rounded-xl transition-all duration-200 overflow-hidden relative
                        ${isActive ? 'bg-white dark:bg-slate-800 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}
                      `}
                    >
                      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${project.color}`}></div>
                      <div className={`ml-2 p-1.5 rounded-lg text-white shadow-sm ${project.color} bg-opacity-90`}>
                        <IconComponent size={14} strokeWidth={2.5} />
                      </div>
                      {isSidebarOpen && (
                        <span className={`truncate font-medium ${isActive ? 'text-slate-800 dark:text-slate-200' : 'text-slate-600 dark:text-slate-400'}`}>
                          {project.name}
                        </span>
                      )}
                    </button>
                    {isSidebarOpen && (
                      <div className="absolute right-2 flex opacity-0 group-hover:opacity-100 transition-opacity bg-white dark:bg-slate-800 shadow-sm rounded-lg p-0.5 border border-slate-100 dark:border-slate-700">
                        <button onClick={(e) => { e.stopPropagation(); openEditProjectModal(project); }} className="p-1.5 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-md transition-all">
                          <Pencil size={12} />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); deleteProject(project.id); }} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-all">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </nav>

          {isSidebarOpen && (
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
              <button onClick={() => setDarkMode(!darkMode)} className="w-full flex items-center justify-center gap-2 p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all text-sm font-medium">
                {darkMode ? <Sun size={16} /> : <Moon size={16} />}
                {darkMode ? 'Modo Claro' : 'Modo Oscuro'}
              </button>
              <button onClick={() => { setProjectToEdit(null); setShowProjectModal(true); }} className="w-full flex items-center justify-center gap-2 bg-slate-900 dark:bg-indigo-600 text-white p-3 rounded-xl hover:bg-slate-800 dark:hover:bg-indigo-700 transition-all shadow-md hover:shadow-lg font-medium text-sm transform active:scale-95">
                <Plus size={18} /> Nuevo Proyecto
              </button>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
          {!navigator.onLine && (
            <div className="bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 text-xs py-1 text-center font-medium flex justify-center items-center gap-2">
              <WifiOff size={12}/> Modo Offline: Los cambios se guardarán localmente y se subirán al conectar.
            </div>
          )}
          
          {activeView === 'dashboard' ? (
            <DashboardView 
              projects={projects} 
              addTask={addTask}
              updateTaskStatus={updateTaskStatus} 
              deleteTask={deleteTask}
              toggleSubtask={toggleSubtask}
              addSubtask={addSubtask}
              openEditTaskModal={openEditTaskModal}
            />
          ) : (
            <ProjectView 
              project={projects.find(p => p.id === activeView)} 
              addTask={addTask}
              updateTaskStatus={updateTaskStatus}
              deleteTask={deleteTask}
              addSubtask={addSubtask}
              toggleSubtask={toggleSubtask}
              openEditProjectModal={openEditProjectModal}
              openEditTaskModal={openEditTaskModal}
            />
          )}
        </main>

        {/* Modales */}
        {showProjectModal && (
          <ProjectModal onClose={() => setShowProjectModal(false)} onSubmit={projectToEdit ? handleUpdateProject : handleCreateProject} initialData={projectToEdit} />
        )}
        {showTaskModal && (
          <TaskModal onClose={() => setShowTaskModal(false)} onSubmit={handleUpdateTask} initialData={taskToEdit} />
        )}
      </div>
    </div>
  );
}

// --- COMPONENTES VISUALES ---

function DashboardView({ projects, addTask, updateTaskStatus, deleteTask, toggleSubtask, addSubtask, openEditTaskModal }) {
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [expandedTasks, setExpandedTasks] = useState(new Set());
  const [newSubtaskInputs, setNewSubtaskInputs] = useState({});

  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskProject, setQuickTaskProject] = useState('');
  const [quickTaskPriority, setQuickTaskPriority] = useState('MEDIUM');

  useEffect(() => {
    if (projects.length > 0 && !quickTaskProject) {
      setQuickTaskProject(projects[0].id);
    }
  }, [projects]);

  const handleQuickAddTask = () => {
    if (!quickTaskTitle.trim() || !quickTaskProject) return;
    addTask(quickTaskProject, quickTaskTitle, quickTaskPriority);
    setQuickTaskTitle('');
  };

  const allTasks = useMemo(() => projects.flatMap(proj => 
    (proj.tasks || []).map(task => {
        const completedSubtasks = (task.subtasks || []).filter(st => st.completed).length;
        const totalSubtasks = (task.subtasks || []).length;
        const progress = totalSubtasks > 0 ? (completedSubtasks / totalSubtasks) * 100 : 0;
        
        return { 
          ...task, 
          projectId: proj.id, 
          projectName: proj.name,
          projectColor: proj.color,
          projectIcon: proj.icon,
          progress: progress,
          subtasks: task.subtasks || []
        };
    })
  ), [projects]);

  const filteredTasks = allTasks.filter(task => {
    const matchPriority = filterPriority === 'ALL' || task.priority === filterPriority;
    const matchStatus = filterStatus === 'ALL' || task.status === filterStatus;
    return matchPriority && matchStatus;
  });

  const sortedTasks = useMemo(() => {
    let sortableItems = [...filteredTasks];
    if (sortConfig.key !== null) {
      sortableItems.sort((a, b) => {
        let aValue, bValue;
        switch(sortConfig.key) {
          case 'title': aValue = a.title.toLowerCase(); bValue = b.title.toLowerCase(); break;
          case 'projectName': aValue = a.projectName.toLowerCase(); bValue = b.projectName.toLowerCase(); break;
          case 'priority': aValue = PRIORITIES[a.priority].level; bValue = PRIORITIES[b.priority].level; break;
          case 'status': aValue = STATUSES[a.status].level; bValue = STATUSES[b.status].level; break;
          case 'progress': aValue = a.progress; bValue = b.progress; break;
          default: return 0;
        }
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return sortableItems;
  }, [filteredTasks, sortConfig]);

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const toggleExpand = (taskId) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) newExpanded.delete(taskId);
    else newExpanded.add(taskId);
    setExpandedTasks(newExpanded);
  };

  const handleAddSubtask = (projectId, taskId, e) => {
    if (e.key === 'Enter' && e.target.value.trim()) {
      addSubtask(projectId, taskId, e.target.value);
      setNewSubtaskInputs(prev => ({ ...prev, [taskId]: '' }));
    }
  };

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={14} className="opacity-30" />;
    return sortConfig.direction === 'asc' ? <ArrowUp size={14} className="text-indigo-600 dark:text-indigo-400" /> : <ArrowDown size={14} className="text-indigo-600 dark:text-indigo-400" />;
  };

  return (
    <div className="flex flex-col h-full">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 py-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">Resumen Global</h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Gestión centralizada de todas las tareas</p>
          </div>
          
          <div className="flex gap-3">
             <div className="flex items-center gap-2 bg-white dark:bg-slate-800 rounded-lg px-3 py-2 border border-slate-200 dark:border-slate-700 shadow-sm">
              <Filter size={16} className="text-slate-500"/>
              <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} className="bg-transparent text-sm font-medium text-slate-700 dark:text-slate-300 outline-none cursor-pointer">
                <option value="ALL">Todas Prioridades</option>
                <option value="HIGH">Alta</option>
                <option value="MEDIUM">Media</option>
                <option value="LOW">Baja</option>
              </select>
            </div>
             <div className="flex items-center gap-2 bg-white dark:bg-slate-800 rounded-lg px-3 py-2 border border-slate-200 dark:border-slate-700 shadow-sm">
              <CheckCircle2 size={16} className="text-slate-500"/>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="bg-transparent text-sm font-medium text-slate-700 dark:text-slate-300 outline-none cursor-pointer">
                <option value="ALL">Todos Estados</option>
                <option value="TODO">Pendiente</option>
                <option value="IN_PROGRESS">En Progreso</option>
                <option value="DONE">Completada</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Nueva Tarea Rápida */}
      <div className="px-8 mt-6">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-4 items-end md:items-center">
            <div className="flex-1 w-full">
              <label className="text-xs font-bold text-slate-400 uppercase mb-2 block tracking-wider">Añadir Tarea Rápida</label>
              <input type="text" placeholder="¿Qué hay que hacer?" className="w-full text-base border-b-2 border-slate-100 dark:border-slate-700 py-2 outline-none focus:border-indigo-500 bg-transparent transition-colors placeholder:text-slate-300 dark:placeholder:text-slate-600 text-slate-700 dark:text-slate-200" value={quickTaskTitle} onChange={(e) => setQuickTaskTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleQuickAddTask()} />
            </div>
            
            <div className="w-full md:w-auto min-w-[200px]">
               <label className="text-xs font-bold text-slate-400 uppercase mb-2 block tracking-wider">Proyecto</label>
               <div className="relative">
                  <select value={quickTaskProject} onChange={(e) => setQuickTaskProject(e.target.value)} className="w-full appearance-none bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 py-2 px-3 pr-8 rounded-lg outline-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900/50 font-medium text-sm cursor-pointer">
                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    {projects.length === 0 && <option value="">Sin proyectos</option>}
                  </select>
                  <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
               </div>
            </div>

            <div className="w-full md:w-auto">
               <label className="text-xs font-bold text-slate-400 uppercase mb-2 block tracking-wider">Prioridad</label>
               <div className="relative">
                 <select value={quickTaskPriority} onChange={(e) => setQuickTaskPriority(e.target.value)} className="w-full appearance-none bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 py-2 px-3 pr-8 rounded-lg outline-none focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-900/50 font-medium text-sm cursor-pointer">
                    {Object.values(PRIORITIES).map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                 </select>
                 <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"/>
               </div>
            </div>

            <button onClick={handleQuickAddTask} disabled={projects.length === 0} className="w-full md:w-auto bg-indigo-600 dark:bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-indigo-700 dark:hover:bg-indigo-500 flex items-center justify-center gap-2 shadow-md shadow-indigo-200 dark:shadow-none transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed">
              <Plus size={18}/> Añadir
            </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto bg-white dark:bg-slate-900 m-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 relative">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-800/50 sticky top-0 z-10 backdrop-blur-sm">
            <tr>
              <th onClick={() => requestSort('title')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-1/3 group select-none">
                <div className="flex items-center gap-2">Tarea {renderSortIcon('title')}</div>
              </th>
              <th onClick={() => requestSort('projectName')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
                 <div className="flex items-center gap-2">Proyecto {renderSortIcon('projectName')}</div>
              </th>
              <th onClick={() => requestSort('priority')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
                <div className="flex items-center gap-2">Prioridad {renderSortIcon('priority')}</div>
              </th>
              <th onClick={() => requestSort('status')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
                <div className="flex items-center gap-2">Estado {renderSortIcon('status')}</div>
              </th>
              <th onClick={() => requestSort('progress')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
                <div className="flex items-center gap-2">Progreso {renderSortIcon('progress')}</div>
              </th>
              <th className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {sortedTasks.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-16 text-center text-slate-400">
                   <div className="flex flex-col items-center justify-center gap-2">
                     <AlertCircle size={32} className="opacity-20"/>
                     <p>No se encontraron tareas.</p>
                   </div>
                </td>
              </tr>
            ) : (
              sortedTasks.map(task => {
                const isExpanded = expandedTasks.has(task.id);
                const ProjectIcon = ICONS[task.projectIcon] || Folder;
                return (
                  <React.Fragment key={`${task.projectId}-${task.id}`}>
                    <tr className={`group relative hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors ${isExpanded ? 'bg-slate-50 dark:bg-slate-800/30' : ''}`}>
                      <td className="py-4 px-6 align-middle relative">
                        <div className={`absolute left-0 top-0 bottom-0 w-1 ${task.projectColor}`}></div>
                        <div className="flex items-center gap-3 pl-2">
                          <button onClick={() => toggleExpand(task.id)} className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`}>
                             <ChevronRight size={16}/>
                          </button>
                          <button 
                            onClick={() => updateTaskStatus(task.projectId, task.id, task.status === 'DONE' ? 'TODO' : 'DONE')}
                            className={`text-slate-400 hover:text-emerald-500 transition-colors flex-shrink-0`}
                          >
                            {task.status === 'DONE' ? <CheckSquare className="text-emerald-500" size={20} /> : <Square size={20} />}
                          </button>
                          <span className={`font-medium ${task.status === 'DONE' ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}>
                            {task.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-6 align-middle">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-sm">
                           <span className={`p-1 rounded-full text-white ${task.projectColor}`}>
                             <ProjectIcon size={10} strokeWidth={3} />
                           </span>
                          {task.projectName}
                        </span>
                      </td>
                      <td className="py-4 px-6 align-middle">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold border ${PRIORITIES[task.priority].color}`}>
                          {task.priority === 'HIGH' && <AlertCircle size={12}/>}
                          {PRIORITIES[task.priority].label}
                        </span>
                      </td>
                      <td className="py-4 px-6 align-middle">
                         <div className="relative">
                           <select value={task.status} onChange={(e) => updateTaskStatus(task.projectId, task.id, e.target.value)} className={`appearance-none text-xs font-bold px-3 py-1.5 pr-8 rounded-lg border outline-none cursor-pointer transition-colors ${STATUSES[task.status].color}`}>
                              {Object.entries(STATUSES).map(([key, val]) => <option key={key} value={key}>{val.label}</option>)}
                            </select>
                            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none"/>
                         </div>
                      </td>
                      <td className="py-4 px-6 align-middle">
                        {task.subtasks.length > 0 ? (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 w-24 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-100 dark:border-slate-700">
                              <div className={`h-full rounded-full transition-all duration-500 ${task.progress === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`} style={{ width: `${task.progress}%` }}></div>
                            </div>
                            <span className="text-xs text-slate-500 font-bold w-8 text-right">{Math.round(task.progress)}%</span>
                          </div>
                        ) : <span className="text-xs text-slate-300 italic">—</span>}
                      </td>
                      <td className="py-4 px-6 align-middle text-right">
                         <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => openEditTaskModal(task, task.projectId)} className="p-2 text-slate-300 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-all" title="Editar tarea">
                                <Edit size={16}/>
                            </button>
                            <button onClick={() => deleteTask(task.projectId, task.id)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all" title="Eliminar tarea">
                                <Trash2 size={16}/>
                            </button>
                         </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/50 dark:bg-slate-900/20 border-b border-slate-100 dark:border-slate-800 animate-in slide-in-from-top-2 duration-200">
                        <td colSpan="6" className="py-4 px-14">
                           <div className="ml-8 pl-6 border-l-2 border-slate-200 dark:border-slate-700 space-y-3">
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                                <ListTodo size={14}/> Subtareas
                              </p>
                              {task.subtasks.map(st => (
                                <div key={st.id} className="flex items-center gap-3 group/sub">
                                   <button onClick={() => toggleSubtask(task.projectId, task.id, st.id)} className={`transition-all ${st.completed ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-300 dark:text-slate-600 hover:text-indigo-500'}`}>
                                     {st.completed ? <CheckCircle2 size={18}/> : <Circle size={18}/>}
                                   </button>
                                   <span className={`text-sm transition-colors ${st.completed ? 'text-slate-400 line-through' : 'text-slate-700 dark:text-slate-300'}`}>
                                      {st.title}
                                   </span>
                                </div>
                              ))}
                              <div className="flex items-center gap-3 mt-4 pt-2 border-t border-slate-100/50 dark:border-slate-800 w-full max-w-md">
                                <Plus size={16} className="text-slate-400"/>
                                <input type="text" placeholder="Añadir paso siguiente..." className="bg-transparent text-sm outline-none text-slate-700 dark:text-slate-200 placeholder:text-slate-400 w-full py-1" value={newSubtaskInputs[task.id] || ''} onChange={(e) => setNewSubtaskInputs(prev => ({ ...prev, [task.id]: e.target.value }))} onKeyDown={(e) => handleAddSubtask(task.projectId, task.id, e)} />
                              </div>
                           </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProjectView({ project, addTask, updateTaskStatus, deleteTask, addSubtask, toggleSubtask, openEditProjectModal, openEditTaskModal }) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('MEDIUM');
  
  // Estados para tabla dentro del proyecto
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [expandedTasks, setExpandedTasks] = useState(new Set());
  const [newSubtaskInputs, setNewSubtaskInputs] = useState({});

  if (!project) return <div>Proyecto no encontrado</div>;

  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return;
    addTask(project.id, newTaskTitle, newTaskPriority);
    setNewTaskTitle('');
  };
  
  const ProjectIcon = ICONS[project.icon] || Folder;

  // Preparar datos para tabla (similar a Dashboard)
  const tasks = useMemo(() => {
    const rawTasks = project.tasks || [];
    return rawTasks.map(task => {
        const completedSubtasks = (task.subtasks || []).filter(st => st.completed).length;
        const totalSubtasks = (task.subtasks || []).length;
        const progress = totalSubtasks > 0 ? (completedSubtasks / totalSubtasks) * 100 : 0;
        
        return { 
          ...task, 
          progress,
          subtasks: task.subtasks || []
        };
    });
  }, [project]);

  // Ordenar tareas
  const sortedTasks = useMemo(() => {
    let sortableItems = [...tasks];
    if (sortConfig.key !== null) {
      sortableItems.sort((a, b) => {
        let aValue, bValue;
        switch(sortConfig.key) {
          case 'title': aValue = a.title.toLowerCase(); bValue = b.title.toLowerCase(); break;
          case 'priority': aValue = PRIORITIES[a.priority].level; bValue = PRIORITIES[b.priority].level; break;
          case 'status': aValue = STATUSES[a.status].level; bValue = STATUSES[b.status].level; break;
          case 'progress': aValue = a.progress; bValue = b.progress; break;
          default: return 0;
        }
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return sortableItems;
  }, [tasks, sortConfig]);

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const toggleExpand = (taskId) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(taskId)) newExpanded.delete(taskId);
    else newExpanded.add(taskId);
    setExpandedTasks(newExpanded);
  };

  const handleAddSubtask = (projectId, taskId, e) => {
    if (e.key === 'Enter' && e.target.value.trim()) {
      addSubtask(projectId, taskId, e.target.value);
      setNewSubtaskInputs(prev => ({ ...prev, [taskId]: '' }));
    }
  };

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) return <ArrowUpDown size={14} className="opacity-30" />;
    return sortConfig.direction === 'asc' ? <ArrowUp size={14} className="text-indigo-600 dark:text-indigo-400" /> : <ArrowDown size={14} className="text-indigo-600 dark:text-indigo-400" />;
  };

  return (
    <div className="flex flex-col h-full">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 py-8 relative">
        <button 
           onClick={() => openEditProjectModal(project)}
           className="absolute top-6 right-8 p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
           title="Editar detalles del proyecto"
        >
          <Pencil size={20}/>
        </button>

        <div className="flex items-center gap-4 mb-2">
          <div className={`p-3 rounded-xl text-white shadow-lg ${project.color} transform transition-transform hover:scale-105`}>
            <ProjectIcon size={32} strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-slate-800 dark:text-white tracking-tight">{project.name}</h2>
          </div>
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-base pl-[4.5rem]">{project.description}</p>
      </header>

      <div className="flex-1 overflow-y-auto p-8 bg-slate-50 dark:bg-slate-950">
        
        {/* Add Task Form */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 mb-8 flex flex-col md:flex-row gap-5 items-end md:items-center">
          <div className="flex-1 w-full">
            <label className="text-xs font-bold text-slate-400 uppercase mb-2 block tracking-wider">Nueva Tarea</label>
            <input 
              type="text" 
              placeholder="¿Qué hay que hacer?" 
              className="w-full text-lg border-b-2 border-slate-100 dark:border-slate-700 py-2 outline-none focus:border-indigo-500 bg-transparent transition-colors placeholder:text-slate-300 dark:placeholder:text-slate-600 text-slate-700 dark:text-slate-200"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddTask()}
            />
          </div>
          <div className="w-full md:w-auto">
             <label className="text-xs font-bold text-slate-400 uppercase mb-2 block tracking-wider">Prioridad</label>
             <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1.5 gap-1">
                {Object.values(PRIORITIES).map(p => (
                  <button
                    key={p.value}
                    onClick={() => setNewTaskPriority(p.value)}
                    className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${newTaskPriority === p.value ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-800 dark:text-white ring-1 ring-slate-200 dark:ring-slate-600' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
                  >
                    {p.label}
                  </button>
                ))}
             </div>
          </div>
          <button onClick={handleAddTask} className="w-full md:w-auto bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-md shadow-indigo-200 dark:shadow-none">
            <Plus size={20}/> Añadir
          </button>
        </div>

        {/* Task Table (Reemplaza la lista anterior) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 relative overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-800/50">
              <tr>
                <th onClick={() => requestSort('title')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-1/3 group select-none">
                  <div className="flex items-center gap-2">Tarea {renderSortIcon('title')}</div>
                </th>
                <th onClick={() => requestSort('priority')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
                  <div className="flex items-center gap-2">Prioridad {renderSortIcon('priority')}</div>
                </th>
                <th onClick={() => requestSort('status')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
                  <div className="flex items-center gap-2">Estado {renderSortIcon('status')}</div>
                </th>
                <th onClick={() => requestSort('progress')} className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group select-none">
                  <div className="flex items-center gap-2">Progreso {renderSortIcon('progress')}</div>
                </th>
                <th className="py-4 px-6 text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedTasks.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-16 text-center text-slate-400">
                     <div className="flex flex-col items-center justify-center gap-2">
                       <ListTodo size={32} className="opacity-20"/>
                       <p>No hay tareas en este proyecto.</p>
                     </div>
                  </td>
                </tr>
              ) : (
                sortedTasks.map(task => {
                  const isExpanded = expandedTasks.has(task.id);
                  return (
                    <React.Fragment key={task.id}>
                      <tr className={`group relative hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors ${isExpanded ? 'bg-slate-50 dark:bg-slate-800/30' : ''}`}>
                        <td className="py-4 px-6 align-middle relative">
                          <div className={`absolute left-0 top-0 bottom-0 w-1 ${project.color}`}></div>
                          <div className="flex items-center gap-3 pl-2">
                            <button onClick={() => toggleExpand(task.id)} className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`}>
                               <ChevronRight size={16}/>
                            </button>
                            <button 
                              onClick={() => updateTaskStatus(project.id, task.id, task.status === 'DONE' ? 'TODO' : 'DONE')}
                              className={`text-slate-400 hover:text-emerald-500 transition-colors flex-shrink-0`}
                            >
                              {task.status === 'DONE' ? <CheckSquare className="text-emerald-500" size={20} /> : <Square size={20} />}
                            </button>
                            <span className={`font-medium ${task.status === 'DONE' ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}>
                              {task.title}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6 align-middle">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold border ${PRIORITIES[task.priority].color}`}>
                            {task.priority === 'HIGH' && <AlertCircle size={12}/>}
                            {PRIORITIES[task.priority].label}
                          </span>
                        </td>
                        <td className="py-4 px-6 align-middle">
                           <div className="relative">
                             <select value={task.status} onChange={(e) => updateTaskStatus(project.id, task.id, e.target.value)} className={`appearance-none text-xs font-bold px-3 py-1.5 pr-8 rounded-lg border outline-none cursor-pointer transition-colors ${STATUSES[task.status].color}`}>
                                {Object.entries(STATUSES).map(([key, val]) => <option key={key} value={key}>{val.label}</option>)}
                              </select>
                              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none"/>
                           </div>
                        </td>
                        <td className="py-4 px-6 align-middle">
                          {task.subtasks.length > 0 ? (
                            <div className="flex items-center gap-2">
                              <div className="flex-1 w-24 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-100 dark:border-slate-700">
                                <div className={`h-full rounded-full transition-all duration-500 ${task.progress === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`} style={{ width: `${task.progress}%` }}></div>
                              </div>
                              <span className="text-xs text-slate-500 font-bold w-8 text-right">{Math.round(task.progress)}%</span>
                            </div>
                          ) : <span className="text-xs text-slate-300 italic">—</span>}
                        </td>
                        <td className="py-4 px-6 align-middle text-right">
                           <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openEditTaskModal(task, project.id)} className="p-2 text-slate-300 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-all" title="Editar tarea">
                                  <Edit size={16}/>
                              </button>
                              <button onClick={() => deleteTask(project.id, task.id)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all" title="Eliminar tarea">
                                  <Trash2 size={16}/>
                              </button>
                           </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-50/50 dark:bg-slate-900/20 border-b border-slate-100 dark:border-slate-800 animate-in slide-in-from-top-2 duration-200">
                          <td colSpan="5" className="py-4 px-14">
                             <div className="ml-8 pl-6 border-l-2 border-slate-200 dark:border-slate-700 space-y-3">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-3 flex items-center gap-2">
                                  <ListTodo size={14}/> Subtareas
                                </p>
                                {task.subtasks.map(st => (
                                  <div key={st.id} className="flex items-center gap-3 group/sub">
                                     <button onClick={() => toggleSubtask(project.id, task.id, st.id)} className={`transition-all ${st.completed ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-300 dark:text-slate-600 hover:text-indigo-500'}`}>
                                       {st.completed ? <CheckCircle2 size={18}/> : <Circle size={18}/>}
                                     </button>
                                     <span className={`text-sm transition-colors ${st.completed ? 'text-slate-400 line-through' : 'text-slate-700 dark:text-slate-300'}`}>
                                        {st.title}
                                     </span>
                                  </div>
                                ))}
                                <div className="flex items-center gap-3 mt-4 pt-2 border-t border-slate-100/50 dark:border-slate-800 w-full max-w-md">
                                  <Plus size={16} className="text-slate-400"/>
                                  <input type="text" placeholder="Añadir paso siguiente..." className="bg-transparent text-sm outline-none text-slate-700 dark:text-slate-200 placeholder:text-slate-400 w-full py-1" value={newSubtaskInputs[task.id] || ''} onChange={(e) => setNewSubtaskInputs(prev => ({ ...prev, [task.id]: e.target.value }))} onKeyDown={(e) => handleAddSubtask(project.id, task.id, e)} />
                                </div>
                             </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ProjectModal({ onClose, onSubmit, initialData }) {
  const [name, setName] = useState(initialData?.name || '');
  const [desc, setDesc] = useState(initialData?.description || '');
  const [selectedColor, setSelectedColor] = useState(initialData?.color || PROJECT_COLORS[0]);
  const [selectedIcon, setSelectedIcon] = useState(initialData?.icon || 'Folder');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name, description: desc, color: selectedColor, icon: selectedIcon });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] border border-slate-100 dark:border-slate-800">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-slate-900 sticky top-0 z-10">
           <h3 className="font-bold text-xl text-slate-800 dark:text-white">{initialData ? 'Editar Proyecto' : 'Nuevo Proyecto'}</h3>
           <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors">
             <X size={20} />
           </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900">
          <div className="space-y-4">
            <div>
               <label className="block text-xs font-bold text-slate-400 uppercase mb-2 tracking-wide">Nombre</label>
               <input 
                 type="text" 
                 className="w-full border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 dark:focus:ring-indigo-900/50 transition-all font-medium text-slate-700"
                 placeholder="Ej: Rediseño App"
                 value={name}
                 onChange={e => setName(e.target.value)}
                 autoFocus
               />
            </div>
            <div>
               <label className="block text-xs font-bold text-slate-400 uppercase mb-2 tracking-wide">Descripción</label>
               <input 
                 type="text" 
                 className="w-full border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 dark:focus:ring-indigo-900/50 transition-all font-medium text-slate-700"
                 placeholder="Breve descripción..."
                 value={desc}
                 onChange={e => setDesc(e.target.value)}
               />
            </div>
          </div>
          <div>
             <label className="block text-xs font-bold text-slate-400 uppercase mb-3 tracking-wide">Color</label>
             <div className="grid grid-cols-10 gap-2">
               {PROJECT_COLORS.map(color => (
                 <button
                   key={color}
                   type="button"
                   onClick={() => setSelectedColor(color)}
                   className={`w-8 h-8 rounded-full ${color} transition-all duration-200 ${selectedColor === color ? 'ring-2 ring-offset-2 ring-slate-400 scale-110 shadow-md' : 'hover:scale-110 hover:shadow-sm'}`}
                 />
               ))}
             </div>
          </div>
          <div>
             <label className="block text-xs font-bold text-slate-400 uppercase mb-3 tracking-wide">Icono</label>
             <div className="grid grid-cols-6 gap-2">
               {Object.entries(ICONS).map(([key, Icon]) => (
                 <button
                   key={key}
                   type="button"
                   onClick={() => setSelectedIcon(key)}
                   className={`flex items-center justify-center p-3 rounded-xl border-2 transition-all duration-200 ${selectedIcon === key ? 'bg-indigo-50 dark:bg-indigo-900/30 border-indigo-500 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'border-slate-100 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-600 dark:hover:text-slate-300'}`}
                 >
                   <Icon size={24} strokeWidth={1.5} />
                 </button>
               ))}
             </div>
          </div>
        </form>
        <div className="p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex gap-3 sticky bottom-0 z-10">
           <button type="button" onClick={onClose} className="flex-1 px-4 py-3 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors">Cancelar</button>
           <button onClick={handleSubmit} disabled={!name.trim()} className="flex-1 px-4 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 dark:shadow-none disabled:opacity-50 disabled:cursor-not-allowed transform active:scale-95">Guardar</button>
        </div>
      </div>
    </div>
  );
}

function TaskModal({ onClose, onSubmit, initialData }) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [priority, setPriority] = useState(initialData?.priority || 'MEDIUM');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSubmit({ title, priority });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-slate-100 dark:border-slate-800">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-white dark:bg-slate-900">
           <h3 className="font-bold text-xl text-slate-800 dark:text-white">Editar Tarea</h3>
           <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors">
             <X size={20} />
           </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-6 bg-white dark:bg-slate-900">
          <div>
             <label className="block text-xs font-bold text-slate-400 uppercase mb-2 tracking-wide">Título de la Tarea</label>
             <input 
               type="text" 
               className="w-full border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white rounded-xl px-4 py-3 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 dark:focus:ring-indigo-900/50 transition-all font-medium text-slate-700"
               value={title}
               onChange={e => setTitle(e.target.value)}
               autoFocus
             />
          </div>
          <div>
             <label className="block text-xs font-bold text-slate-400 uppercase mb-3 tracking-wide">Prioridad</label>
             <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1.5 gap-1">
                {Object.values(PRIORITIES).map(p => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPriority(p.value)}
                    className={`flex-1 px-2 py-2 text-xs font-bold rounded-lg transition-all ${priority === p.value ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-800 dark:text-white ring-1 ring-slate-200 dark:ring-slate-600' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
                  >
                    {p.label}
                  </button>
                ))}
             </div>
          </div>
          <div className="flex gap-3 pt-2">
             <button type="button" onClick={onClose} className="flex-1 px-4 py-3 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors">Cancelar</button>
             <button type="submit" disabled={!title.trim()} className="flex-1 px-4 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 dark:shadow-none disabled:opacity-50">Guardar Cambios</button>
          </div>
        </form>
      </div>
    </div>
  );
}
