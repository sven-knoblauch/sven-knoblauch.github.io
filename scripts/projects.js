const projects = [
    {
        "name": "Flowfield",
        "description": "Flowfields are generated with 2D perlin noise and are maps, which describe a flow of particles. These particles can then be animated to traverse the map.",
        "tags": ["perlin noise", "generative art", "particles"],
        "image": "projects/flowfield/icon.png",
        "url": "projects/flowfield/flowfield.html"
    },
    {
        "name": "Perlin Noise 1D",
        "description": "Perlin Noise 1D is a one dimensional noise with no jumps on adjacent points, which is used often for generative art",
        "tags": ["noise"],
        "image": "projects/perlinnoise1D/icon.png",
        "url": "projects/perlinnoise1D/perlinnoise1D.html"
    },
    {
        "name": "Perlin Noise 2D",
        "description": "Perlin Noise 2D is a two dimensional noise with no jumps on adjacent points, which is used often for generative art such as flowfields and similar problems",
        "tags": ["noise"],
        "image": "projects/perlinnoise2D/icon.png",
        "url": "projects/perlinnoise2D/perlinnoise2D.html"
    },
    {
        "name": "Newton's method",
        "description": "The Newton-Raphson method is a root finding algorithm and can be used to find x-intercepts of real valued functions. It is an iterative algorithm which uses the tangent of the function for the guideline of the next iteration step.",
        "tags": ["math", "optimization", "machine learning"],
        "image": "projects/newtons_method/icon.png",
        "url": "projects/newtons_method/newtons_method.html"
    },
    {
        "name": "Perceptron",
        "description": "The Perceptron learning algorithm learns a decision line in a finite number of steps, if the problem is linearly separable. The decision line consists of a weight vector and a bias.",
        "tags": ["machine learning", "perceptron"],
        "image": "projects/perceptron/icon.png",
        "url": "projects/perceptron/perceptron.html"
    },
    {
        "name": "Midpoint Algorithm",
        "description": "The Midpoint Algorithm is a simple algorithm to rasterize predetermined shapes. Because of a low number of multiplications it is also a fast algorithm and can be used for various shapes",
        "tags": ["render pipeline", "rasterization"],
        "image": "projects/midpoint-algorithm/icon.png",
        "url": "projects/midpoint-algorithm/midpoint-algorithm.html"
    },
    {
        "name": "Scanline Algorithm",
        "description": "The Scanline Algorithm is a rasterization algorithm, which uses scanlines to rasterize triangles.",
        "tags": ["render pipeline", "rasterization"],
        "image": "projects/scanline-algorithm/icon.png",
        "url": "projects/scanline-algorithm/scanline-algorithm.html"
    }
]

const chip_container = document.getElementById("projects-chips-container");
var search_tags = [];

function add_chip(name){
    var chip = document.createElement("div");
    var text = document.createElement("div");
    text.appendChild(document.createTextNode(name));
    chip.appendChild(text);
    chip.classList.add("chips");
    chip.classList.add("noselect");
    text.classList.add("noselect");
    
    var img = document.createElement("img");
    img.src = "images/checkmark.svg";
    chip.appendChild(img);

    chip_container.appendChild(chip);

    //on click
    chip.onclick = function(event) {
        if(search_tags.includes(name)) {
            img.classList.toggle("is-show");
            var index = search_tags.indexOf(name);
            search_tags.splice(index, 1);
            filter_projects();
        }else{
            img.classList.toggle("is-show");
            search_tags.push(name);
            filter_projects();
        }
    }

}

const projects_container = document.getElementById("project-container");

function add_project(name, description, img_url, html_url){    
    var card = document.createElement("div");
    card.className += " project-card";

  

    var text_container = document.createElement("div");

    var text1 = document.createElement("div");
    text1.appendChild(document.createTextNode(name));
    var text2 = document.createElement("div");
    text2.appendChild(document.createTextNode(description));
    text_container.appendChild(text1);
    text_container.appendChild(text2);
    

    var project_link = document.createElement("a");
    project_link.className += " project-card-link noselect";
    project_link.appendChild(document.createTextNode("Goto Project"));
    project_link.href = html_url;
    text_container.appendChild(project_link);



    var img = document.createElement("img");
    img.src = img_url;


    card.appendChild(text_container);
    card.appendChild(img);

    projects_container.appendChild(card);
}

async function load_projects(){
    projects.forEach(project => {
        add_project(project.name, project.description, project.image, project.url);
    });
}

function load_chips(){
    var tags = [];
    projects.forEach(element => {
        tags = tags.concat(element.tags);
    });
    var tags = [...new Set(tags)];
    tags.forEach(element => {
        add_chip(element);
    });
}

const input_field =  document.getElementById("project-searchbar");

function filter_projects(){
    const search_string = input_field.value;

    var idc = [];

    for (i=0; i < projects.length; i++){
        const name = projects[i].name;
        const tags = projects[i].tags;
        if(name.includes(search_string)){

            const result = search_tags.every(val => tags.includes(val));
            if(result){
                idc.push(i);
            }

        }
    }

    for (let index = 0; index < projects.length; index++) {
        
        if(idc.includes(index)){
            projects_container.children[index].style.display = "flex";
        }else{
            projects_container.children[index].style.display = "none";
        }

    }


}

load_projects();
load_chips();


const n = 20;
const colors = ["#1a7788","#e04257"];
const elem_id = "background";
const scaling_factor = 4;
const t = 4;

const box = document.getElementById(elem_id);
let width = box.offsetWidth;
let height = box.offsetHeight;

function setup() {
	createParticles();
  	window.addEventListener('resize', updateParticle);
}

function updateParticle(){
    console.log("updated particles");



    width = box.offsetWidth;
    height = box.offsetHeight;
    clear();
    
    if(width < 1){
        return
    }

    for (let i = 0; i < n; i++) {
        let x = t * random(0, width/t);
        let y = t * random(0, height/t);
        let c = color(random(colors));
        let size = random(5, 5 + 2 * scaling_factor);
        
        fill(c);
        ellipse(x,y,size);
    }
}

function createParticles() {
    console.log("create particles");
    createCanvas(width, height).parent(elem_id);
    noStroke();
    for (let i = 0; i < n; i++) {
        
        let x = t * random(0, width/t);
        let y = t * random(0, height/t);
        let c = color(random(colors));
        let size = random(5, 5 + 2 * scaling_factor);
        
    fill(c);
        ellipse(x,y,size);
    }
}